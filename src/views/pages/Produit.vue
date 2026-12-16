
<script setup>
import LoadingOverlay from '@/components/LoadingOverlay.vue';
import SecretCodeDialog from '@/components/SecretCodeDialog.vue';
import {
  addStockAPI,
  checkSecretKeyStatus,
  createCategorie,
  createProductAPI,
  deleteCategorie,
  deleteProductAPI,
  deleteStockHistory,
  fetchProduits,
  fetchStockHistory,
  fetchUserProfilById,
  generateReportStockAPI,
  getCategoryByUser,
  getUsersCreatedByMe,
  stockViewAPI,
  subtrackStock,
  updateProductAPI
} from '@/service/Api';
import { formatDate } from '@/utils/formatters';

import { clearAllCache, loadCache, saveCache } from '@/utils/cache.js';
import { FilterMatchMode } from '@primevue/core/api';
import jsPDF from 'jspdf';
import autoTable from "jspdf-autotable";
import { useToast } from 'primevue/usetoast';
import { computed, onMounted, ref, watch } from 'vue';
const toast = useToast();

// --- state ---
const categorys = ref([]);
const products = ref([]);
const productDialog = ref(false);
const deleteProductDialog = ref(false);
const deleteProductsDialog = ref(false);
const product = ref({});
const selectedProducts = ref([]);
const userProfile = ref(null);

const filters = ref({ global: { value: null, matchMode: FilterMatchMode.CONTAINS } });

const filetersHistoy = ref({global: {value: null, matchMode: FilterMatchMode.CONTAINS}});

const submitted = ref(false);
const showSensitiveInfo = ref(false);
const secretKey = ref('');
const secretDialog = ref(false);
const submittedSecret = ref(false);

const allUsers = ref([]);
const childUsers = ref([]);
const user = ref(null);

const selectedUserFilter = ref(null); // null = par défaut -> utilisateur connecté
const selectedUserProfile = ref(null);

const selectedCategoryFilter = ref(null);
const ajoutStockDialog =ref(false);
const sortieStockDialog = ref(false);
const stockQuantity = ref(0);

const motif = ref(null);

const hasSecretKey = ref(false);

const historyDialog = ref(false);
const historyList = ref([]);

const dt = ref();

const startDate = ref(null);
const endDate = ref(null);
const loadingHistory = ref(false);


// dialog/category state
const categoryDialog = ref(false);
const category = ref({ name: '' });
const submittedCategory = ref(false);
const deleteCategoryDialog = ref(false);
const categoryToDelete = ref(null);
const histoToDelete = ref(null);


const isSecretValidatedForView = ref(false);
const deleteMode = ref(null);
const histoDeleteDialog = ref(false);
const isLoading = ref(false);
const userStatus = localStorage.getItem('status');
const stockFile = ref(null);
// ------------------
// Utilities / loaders
// ------------------
async function normalizeProfileResponse(res) {
  // Accept either object or [object]
  return Array.isArray(res) ? res[0] : res;
}

/// groupe de fiscale DGI
const taxGroups = [
    { label: 'A - Exonéré (0 %)', value: 'A' },
    { label: 'B - TVA (16 %)', value: 'B' },
    { label: 'C - TVA (5 %)', value: 'C' },
    { label: 'F - TVA (16 %)', value: 'F' },
    { label: 'G - TVA (5 %)', value: 'G' },
    { label: 'O - TVA (1 %)', value: 'O' },
    { label: 'P - TVA (1 %)', value: 'P' },
    { label: 'Q - TVA (8 %)', value: 'Q' },
    { label: 'R - TVA (8 %)', value: 'R' },
];




const handleTvaChange = () => {
    if (!product.value.tva) {
        product.value.tax_group = 'A'
    } else if (product.value.tax_group === 'A') {
        product.value.tax_group = 'B'
    }
}


const unitTypes = [
    { label: 'Unité / Quantité', value: 'COUNT' },
    { label: 'Poids', value: 'WEIGHT' },
    { label: 'Volume', value: 'VOLUME' },
    { label: 'Mesure / Longueur', value: 'MEASURE' }
]

const stockUnitsByType = {
    COUNT: [
        { label: 'Pièce', value: 'piece' },
        { label: 'Paquet', value: 'paquet' },
        { label: 'Carton', value: 'carton' },
        { label: 'Boîte',  value: 'boîte' },
        { label: 'Sac', value: 'sac' },
        { label: 'Lot', value: 'lot' }
    ],

    WEIGHT: [
        { label: 'Kilogramme (kg)', value: 'kg' },
        { label: 'Gramme (g)', value: 'g' },
        { label: 'Tonne (t)', value: 't' }
    ],

    VOLUME: [
        { label: 'Litre (L)', value: 'L' },
        { label: 'Millilitre (ml)', value: 'ml' },
        { label: 'Mètre cube (m³)', value: 'm3' }
    ],

    MEASURE: [
        { label: 'Mètre (m)', value: 'm' },
        { label: 'Centimètre (cm)', value: 'cm' },
        { label: 'Mètre carré (m²)', value: 'm2' },
        { label: 'Mètre cube (m³)', value: 'm3' }
    ]
}

const availableStockUnits = computed(() => {
    return stockUnitsByType[product.value.unit_type] || []
})

const handleUnitTypeChange = () => {
    const units = stockUnitsByType[product.value.unit_type] || []

    const exists = units.some(
        unit => unit.value === product.value.stock_unit
    )

    if (!exists) {
        product.value.stock_unit = units.length
            ? units[0].value
            : ''
    }

    if (product.value.unit_type === 'COUNT') {
        product.value.sale_unit = product.value.stock_unit
    } else {
        product.value.sale_unit = product.value.stock_unit
    }
}
watch(
    () => product.value.stock_unit,
    (newUnit) => {
        if (product.value.unit_type === 'COUNT') {
            product.value.sale_unit = newUnit
        }
    }
)

// selectionner l'image 

const selectedImage = ref(null)
const imagePreview = ref(null)

const handleImageSelect = (event) => {
    const file = event.target.files?.[0]

    if (!file) return

    if (!file.type.startsWith('image/')) {
        toast.add({
            severity: 'error',
            summary: 'Erreur',
            detail: 'Veuillez sélectionner une image valide.',
            life: 3000
        })
        return
    }

    selectedImage.value = file
    imagePreview.value = URL.createObjectURL(file)
}

const removeProductImage = () => {
    selectedImage.value = null
    imagePreview.value = null
}



async function loadUserProfile(userId) {
  const cached = loadCache('userProfile');
  if (cached) { userProfile.value = cached; return; }
  try {
    const result = await fetchUserProfilById(userId);
    userProfile.value = await normalizeProfileResponse(result);
    saveCache('userProfile', userProfile.value);
  } catch (error) {
    console.error('Erreur récupération profil utilisateur', error);
  }
}

async function getUserChildren() {
  try {
    const allCreatedUsers = await getUsersCreatedByMe();
    childUsers.value = Array.isArray(allCreatedUsers) ? allCreatedUsers : [];
    // make sure user.value included (user should be an object with id/username)
    allUsers.value = [user.value, ...childUsers.value].filter(Boolean);
  } catch (err) {
    console.error('Erreur getUserChildren', err);
    childUsers.value = [];
    allUsers.value = user.value ? [user.value] : [];
  }
}

async function loadCategories(userId) {
  try {
    const fetchedCategorys = await getCategoryByUser(userId);
    categorys.value = Array.isArray(fetchedCategorys) ? fetchedCategorys : [];
    saveCache('categories', categorys.value);
  } catch (error) {
    console.error('Erreur récupération catégories', error);
    categorys.value = [];
  }
}

async function loadProducts(userId) {

   isLoading.value = true
  try {
    // Récupérer les produits depuis l'API
    const fetchedProducts = await fetchProduits(userId) || [];

    // Charger le cache
    let cachedProducts = loadCache('products') || [];

    // Enrichir les produits avec category_name
    const enrichProducts = (productsArray) => 
      productsArray.map(p => ({
        ...p,
        category_name: categorys.value.find(c => c.id === p.category)?.name || 'Unknown'
      }));

    if(cachedProducts.length){
      // Recalcule category_name même pour le cache
      products.value = enrichProducts(cachedProducts);
      console.log('Produits chargés depuis le cache et enrichis');
      isLoading.value = false;
      return;
    } else {
      products.value = enrichProducts(Array.isArray(fetchedProducts) ? fetchedProducts : [])
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      saveCache('products', products.value);
      console.log('Produits chargés depuis l’API et mis en cache'); 
    }

  } catch (error) {
    console.error('Erreur récupération produits', error);
    products.value = [];
  }finally{
    isLoading.value= false;
  }

}



// helper: charger categories + produits pour un utilisateur donné
async function loadCategoriesAndProductsForUser(userId) {

  // load categories first so category_name mapping works
  await Promise.all([loadCategories(userId),loadProducts(userId)])
  
}

// ------------------
// Lifecycle
// ------------------
onMounted(async () => {
  const userId = localStorage.getItem('id');
  
  if (!userId) {
    toast.add({ severity: 'warn', summary: 'Utilisateur non identifié', detail: 'Veuillez vous reconnecter.', life: 3000 });
    return;
  }
  
  try {
    // fetch minimal user info (could be id/username)
    const minimalUser = await fetchUserProfilById(userId);
    user.value = await normalizeProfileResponse(minimalUser);

  await Promise.all([
      loadUserProfile(userId),
      getUserChildren(),
      loadCategoriesAndProductsForUser(userId)
    ]);
    selectedUserProfile.value = userProfile.value; 

    selectedUserFilter.value = null;

  } catch (err) {
    console.error('Erreur lors du chargement initial :', err);
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Impossible de charger les données initiales.', life: 3000 });
  }
  await chekeSecretKey();
  await getStockView();
});

async function chekeSecretKey(){
  try{
    const res = await checkSecretKeyStatus();
    hasSecretKey.value = res.has_key || false;
    if(hasSecretKey.value == true){
      console.log('cette utilisateur a un code  secret');
    }else{
      console.log("cette utilisateur n'as pas de code secret")
    }
  }catch(error){
    console.error('Erreur lors de la verification du code');
  }
}

async function getStockView(){
  const userId = localStorage.getItem('id')

  stockFile.value = await stockViewAPI({
    user_id:selectedUserFilter.value || userId
  })
}


// ------------------
// Watchers
// ------------------

const filtedHistory = computed(() => {
  return historyList.value.filter(item => {
    const created = new Date(item.created_at);
    const start = startDate.value? new Date(startDate.value): null;
    const end = endDate.value? new Date(endDate.value):null;

    if(start && end) return created >= start && created <= end;
    if(start) return created >= start;
    if(end) return created >= end;
    return true;
  })
})

function resetDates(){
  startDate.value = null;
  endDate.value = null;
}

async function openHistoryDialog() {
const userId = selectedUserFilter.value || localStorage.getItem('id');
// Charger le cache existant
let cacheHistory = loadCache('historyStock') || [];
try{
  loadingHistory.value = true;
  if (cacheHistory && cacheHistory.length) {
  historyList.value = cacheHistory;
  console.log('Historique chargé depuis le cache');
  } else {
// Récupérer depuis l'API
    const result = await fetchStockHistory(userId);
    historyList.value = Array.isArray(result) ? result : [];
    console.log('Historique chargé depuis l’API');
    saveCache('historyStock',result);
    }
 
  historyDialog.value = true;
}catch(error){
  console.error('error lors du chargement', error);
 } finally{
  loadingHistory.value = false;
 }
}

// histoy stock pdf
function downloadPDFHistory(){
  const doc = new jsPDF();

  const pdfUserName =
    selectedUserProfile.value?.user_name ||
    userProfile.value?.user_name ||
    "Utilisateur inconnu";

  const columns = [
      { header: 'Produit', dataKey: 'product_name' },
      {header: 'Quantite ajoutée', dataKey:'quantity_added'},
      { header: 'Stock après', dataKey: 'new_stock' },
      { header: 'Ajouté par', dataKey: 'added_by_name' },
      { header: 'Date', dataKey: 'created_at' }
  ]
  const rows = filtedHistory.value.map(item => ({
    ...item,
    created_at:formatDate(item.created_at)
  }));
 
  autoTable(doc, {
    head: [columns.map(c => c.header)],
    body: rows.map(row => columns.map(c => row[c.dataKey])),
    startY: 30,
    theme: 'striped'
  });

   doc.text('Historique des stocks', 14, 15);
     doc.text(`Utilisateur : ${pdfUserName}`, 14, 22);
   doc.save('historique_stocks.pdf');
}

// pdf produits 
const isGenerating = ref(false)

 async function downloadPDFProduct(){

  isGenerating.value = true

  try{
    const pdfBlob = await generateReportStockAPI({
      user_id:selectedUserFilter.value
    })

    const blob = new Blob( [pdfBlob], { type: 'application/pdf' } );
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rapport_stock.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    
  }catch(error){
    console.error( "Erreur lors du téléchargement du rapport :", error );
  }finally{
    isGenerating.value = false
  }
 
}


// 1 watcher unique pour selectedUserFilter
watch(selectedUserFilter, async (newUserId) => {

  try {
    // no selection -> revert to connected user
    if (!newUserId) {
      selectedUserProfile.value = userProfile.value;
      await loadCategoriesAndProductsForUser(user.value?.id || localStorage.getItem('id'));
      return;
    }

    const selId = parseInt(newUserId);
    // load profile for selected user (normalize)
    const fetchedProfile = await fetchUserProfilById(selId);
    selectedUserProfile.value = await normalizeProfileResponse(fetchedProfile);

    // load categories + products for selected user (parallel)
    const [cats, prods] = await Promise.all([
      getCategoryByUser(selId),
      fetchProduits(selId)
    ]);

    categorys.value = Array.isArray(cats) ? cats : [];
    products.value = (Array.isArray(prods) ? prods : []).map(p => ({
      ...p,
      category_name: categorys.value.find(c => c.id === p.category)?.name || 'Unknown'
    })).sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
  } catch (error) {
    console.error('Erreur récupération produits/catégories utilisateur', error);
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Impossible de charger les données de l’utilisateur', life: 3000 });
  }
  await getStockView()
});


// verifier le code secret
function verifySecret(result) {

  console.log('Résultat reçu du composant :', result)

  if (result !== true) {
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Code secret invalide',
      life: 3000
    })
    return
  }

  

  showSensitiveInfo.value = true
  secretDialog.value = false

  toast.add({
    severity: 'success',
    summary: 'Succès',
    detail: 'Code secret validé',
    life: 3000
  })

  console.log('deleteMode =', deleteMode.value)

  if (deleteMode.value === 'edite') {
    productDialog.value = true

  } else if (deleteMode.value === 'delete') {
    deleteProductDialog.value = true

  } else if (deleteMode.value === 'ajoutStock') {
    ajoutStockDialog.value = true

  } else if (deleteMode.value === 'deleteHisto') {
    histoDeleteDialog.value = true

  } else if (deleteMode.value === 'sortieStock') {
    sortieStockDialog.value = true

  } else if (deleteMode.value === 'viewSensitive') {
    isSecretValidatedForView.value = true
  }

  secretKey.value = ''
}


// ------------------
// Computed filtered products
// ------------------
const filteredProducts = computed(() => {
  let filtered = products.value;

  if (selectedCategoryFilter.value && selectedCategoryFilter.value !== 'all') {
    filtered = filtered.filter(p => p.category === selectedCategoryFilter.value);
  }

  if (selectedUserFilter.value) {
    filtered = filtered.filter(p => p.user_created === selectedUserFilter.value);
  }

  // Apply global search filter if any
  const q = filters.value.global?.value;
  if (q) {
    const lower = q.toString().toLowerCase();
    filtered = filtered.filter(p =>
      (p.name || '').toString().toLowerCase().includes(lower) ||
      (p.category_name || '').toString().toLowerCase().includes(lower) ||
      (p.barcode || '').toString().toLowerCase().includes(lower)
    );
  }

  return filtered;
});



// force forceRefrech
async function forceRefresh() {
  try {

   const userId = Number( localStorage.getItem('id'));

    if (!userId) {
      toast.add({
        severity: 'warn',
        summary: 'Utilisateur non identifié',
        detail: 'Veuillez vous reconnecter.',
        life: 3000
      });
      return;
    }

    clearAllCache();
    localStorage.removeItem('products');
    localStorage.removeItem('categories');

    products.value.length = 0;
    categorys.value.length = 0;

    await loadUserProfile(userId);
    await loadCategories(userId);
    await loadProducts(userId);

    selectedUserProfile.value = userProfile.value;

    toast.add({
      severity: 'success',
      summary: 'Actualisé',
      detail: 'Les données ont été rechargées depuis le serveur.',
      life: 3000
    });

  } catch (error) {
    console.error("Erreur lors de l'actualisation :", error);

    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Impossible de rafraîchir les données.',
      life: 3000
    });
  }
}

// ------------------
// CRUD + helpers
// ------------------
async function saveCategory() {
  submittedCategory.value = true;
  if (!category.value.name) {
    toast.add({ severity: 'warn', summary: 'Attention', detail: 'Le nom de la catégorie est requis', life: 3000 });
    return;
  }
  try {
    const userCreated = localStorage.getItem('id');
    const newCategory = { ...category.value, user_created: userCreated };
    const created = await createCategorie(newCategory);
    categorys.value.push(created);
    saveCache('categories', categorys.value);
    toast.add({ severity: 'success', summary: 'Succès', detail: 'Catégorie ajoutée', life: 3000 });
    categoryDialog.value = false;
    category.value = { name: '' };
  } catch (error) {
    console.error('Erreur création catégorie', error);
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Échec création', life: 3000 });
  }
}

async function removeCategory() {
  try {
    await deleteCategorie(categoryToDelete.value.id);
    categorys.value = categorys.value.filter(c => c.id !== categoryToDelete.value.id);
    saveCache('categories', categorys.value);
    toast.add({ severity: 'success', summary: 'Supprimée', detail: 'Catégorie supprimée', life: 3000 });
    deleteCategoryDialog.value = false;
    categoryToDelete.value = null;
  } catch (error) {
    console.error('Erreur suppression catégorie', error);
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Impossible de supprimer', life: 3000 });
  }
}

function confirmDeleteCategory(cat) { 
  categoryToDelete.value = cat;
   deleteCategoryDialog.value = true;
  
  }

function openNew() { 
  product.value = { tva:true};
  submitted.value = false; 
  productDialog.value = true;

   }
function hideDialog() { productDialog.value = false; submitted.value = false; }


async function saveProduct() {
    submitted.value = true;

    const currentProduct = product.value;

    const {
        id,
        name,
        price,
        purchase_price,
        stock,
        category: catId,
        barcode
    } = currentProduct;

    // 1. Validation des champs obligatoires
    if (
        !name?.trim() ||
        price === null || price === undefined || price === '' ||
        purchase_price === null || purchase_price === undefined || purchase_price === '' ||
        stock === null || stock === undefined || stock === '' ||
        !catId ||
        !currentProduct.unit_type ||
        !currentProduct.stock_unit
    ) {
        toast.add({
            severity: 'warn',
            summary: 'Attention',
            detail: 'Veuillez remplir tous les champs obligatoires.',
            life: 3000
        });
        return;
    }

    // Vérifier les valeurs numériques
    if (
        !Number.isFinite(Number(price)) ||
        !Number.isFinite(Number(purchase_price)) ||
        !Number.isFinite(Number(stock)) ||
        Number(price) < 0 ||
        Number(purchase_price) < 0 ||
        Number(stock) < 0
    ) {
        toast.add({
            severity: 'warn',
            summary: 'Attention',
            detail: 'Les prix et le stock doivent être des valeurs numériques positives.',
            life: 3000
        });
        return;
    }

    // 2. Vérification du code-barres
    if (barcode?.trim()) {
        const barcodeExists = products.value.some(
            p => p.barcode === barcode.trim() && p.id !== id
        );

        if (barcodeExists) {
            toast.add({
                severity: 'error',
                summary: 'Erreur',
                detail: 'Ce code-barres est déjà utilisé.',
                life: 3000
            });
            return;
        }
    }

    // 3. Vérification du nom
    const normalizedName = name.trim().toLowerCase();

    const nameExists = products.value.some(
        p => p.name?.trim().toLowerCase() === normalizedName && p.id !== id
    );

    if (nameExists) {
        toast.add({
            severity: 'error',
            summary: 'Erreur',
            detail: 'Ce nom est déjà utilisé.',
            life: 3000
        });
        return;
    }

    try {
        const userCreated = localStorage.getItem('id');

        // 4. Préparation des données
        const productData = {
            ...currentProduct,
            name: name.trim(),
            barcode: barcode?.trim() || null,
            price: Number(price),
            purchase_price: Number(purchase_price),
            stock: Number(stock),
            price_unit_quantity: Number(currentProduct.price_unit_quantity || 1),
            user_created: userCreated
        };

        // 5. Cohérence des unités
        if (productData.unit_type === 'COUNT') {
            productData.sale_unit = productData.stock_unit;
        }

        // 6. Cohérence TVA / groupe DGI
        productData.tva = Boolean(productData.tva);

        if (!productData.tva) {
            productData.tax_group = 'A';
        } else if (!productData.tax_group || productData.tax_group === 'A') {
            productData.tax_group = 'B';
        }

        // 7. Normalisation de la date
        if (productData.expiration_date) {
            const date = new Date(productData.expiration_date);

            if (!Number.isNaN(date.getTime())) {
                productData.expiration_date = date.toISOString().split('T')[0];
            }
        } else {
            productData.expiration_date = null;
        }

        // 8. Préparation FormData pour Django
        const formData = new FormData();

        Object.entries(productData).forEach(([key, value]) => {
            // Champs traités séparément
            if (['image', 'tva', 'tax_group'].includes(key)) return;

            if (value === null || value === undefined) {
                return;
            }

            if (typeof value === 'object') {
                formData.append(key, JSON.stringify(value));
            } else {
                formData.append(key, String(value));
            }
        });

        // Envoyer explicitement les champs fiscaux
        formData.append('tva', productData.tva ? 'true' : 'false');
        formData.append('tax_group', productData.tax_group || 'A');

        // Nouvelle image sélectionnée
        if (selectedImage.value) {
            formData.append('image', selectedImage.value);
        }

        // 9. Création ou modification
        let savedProduct;

        if (id) {
            savedProduct = await updateProductAPI(id, formData);

            const index = products.value.findIndex(p => p.id === id);

            if (index !== -1) {
                const category_name =
                    categorys.value.find(c => c.id === savedProduct.category)?.name
                    || 'Unknown';

                products.value[index] = {
                    ...savedProduct,
                    category_name
                };
            } else {
                products.value.unshift(savedProduct);
            }

            toast.add({
                severity: 'success',
                summary: 'Succès',
                detail: 'Produit modifié avec succès.',
                life: 3000
            });

        } else {
            savedProduct = await createProductAPI(formData);

            const category_name =
                categorys.value.find(c => c.id === savedProduct.category)?.name
                || 'Unknown';

            products.value.unshift({
                ...savedProduct,
                category_name
            });

            toast.add({
                severity: 'success',
                summary: 'Succès',
                detail: 'Produit créé avec succès.',
                life: 3000
            });
        }

        // 10. Mise à jour du cache
        saveCache('products', products.value);

        // 11. Réinitialisation de l'image
        selectedImage.value = null;
        imagePreview.value = null;

        hideDialog();

    } catch (error) {
        console.error('Erreur sauvegarde produit :', error.response?.data || error);

        toast.add({
            severity: 'error',
            summary: 'Erreur',
            detail: error.response?.data
                ? JSON.stringify(error.response.data)
                : 'Impossible d’enregistrer le produit.',
            life: 4000
        });
    }
}




function onExpirationChange(e) { product.value.expiration_date = e.value ? e.value.toISOString().split('T')[0] : null; }

async function editProduct(prod) {

  if (!categorys.value.length) await loadCategories(user.value?.id || localStorage.getItem('id'));
  product.value = { ...prod, tva: prod.tva ?? true };

  productDialog.value= true;
  

}

async function deleteProduct() {
  try {
    await deleteProductAPI(product.value.id);
    products.value = products.value.filter(val => val.id !== product.value.id);
    deleteProductDialog.value = false;
    product.value = {};
    toast.add({ severity: 'success', summary: 'Successful', detail: 'Product deleted', life: 3000 });
  } catch (error) {
    console.error('Error deleting product', error);
    toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to delete product', life: 3000 });
  }
}

async function deleteHisto(){
  try{
    await deleteStockHistory(histoToDelete.value.id);
    historyList.value = historyList.value.filter(val => val.id !== histoToDelete.value.id);
     toast.add({ severity: 'success', summary: 'Successful', detail: 'historique supprimée', life: 3000 });
    histoDeleteDialog.value = false;
  }catch(error){
    console.error('erreur lors de la suppression')
  }
}

 function confirmDeleteHisto(histo){
  histoToDelete.value = histo;
  if(hasSecretKey.value == true){
    secretDialog.value = true;
    deleteMode.value ='deleteHisto';
  }else{
    histoDeleteDialog.value = true;
  }

 }

 function openView(){
 
   if (hasSecretKey.value == true){
      deleteMode.value ='viewSensitive',
      secretDialog.value = true;
   }else{
      isSecretValidatedForView.value = true;
   }

 }

function confirmDeleteProduct(prod) {
   product.value = prod;
  
   if(hasSecretKey.value == true){
      secretDialog.value =true;
      deleteMode.value = 'delete';
   }else{
    deleteProductDialog.value = true;
   }
  
}


function confirmDeleteSelected() { deleteProductsDialog.value = true; }

async function deleteSelectedProducts() {
  try {
    for (const selectedProduct of selectedProducts.value) {
      await deleteProductAPI(selectedProduct.id);
    }
    products.value = products.value.filter(val => !selectedProducts.value.includes(val));
    deleteProductsDialog.value = false;
    selectedProducts.value = [];
    toast.add({ severity: 'success', summary: 'Successful', detail: 'Products Deleted', life: 3000 });
  } catch (error) {
    console.error('Error deleting products', error);
    toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to delete products', life: 3000 });
  }
}


function openAjoutStock(prod){
  product.value = prod;
  stockQuantity.value = 0;

  ajoutStockDialog.value = true;

}

function openSortieStock(prod){
      product.value =prod;
     stockQuantity.value =0;

   sortieStockDialog.value = true;

}

// function to add stock
async function addStockToProduct(){
  if(stockQuantity.value <= 0){
      toast.add({ severity: 'warn', summary: 'Attention', detail: 'Quantité invalide', life: 3000 });
      return;
  }
  try{
    const result = await addStockAPI(product.value.id, stockQuantity.value, motif.value);
    let cachedProducts = loadCache('products');
    if (!Array.isArray(cachedProducts)) {
      cachedProducts = [];
    }
    const index = cachedProducts.findIndex(p => p.id === product.value.id);
    if (index !== -1) {
      cachedProducts[index].stock = result.stock_after;
    }
    saveCache('products', cachedProducts);
    loadProducts(localStorage.getItem('id'));
    
    toast.add({
      severity: 'success',
      summary: 'Stock ajouté',
      detail: `Avant : ${result.stock_before} | Après : ${result.stock_after}`,
      life: 3000
    });
    motif.value=null
    ajoutStockDialog.value = false;

  }catch(error){
     console.error("Erreur ajout stock :", error);
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Impossible d’ajouter du stock', life: 3000 });
  }
}

// sortie stock

async function subtraStock() {

  if (stockQuantity.value <= 0) {
    toast.add({
      severity: 'warn',
      summary: 'Attention',
      detail: 'Quantité invalide',
      life: 3000
    });
    return;
  }

  try {
    //  il manquait un await ici
    const result = await subtrackStock(
      product.value.id,
      stockQuantity.value,
      motif.value
    );
    motif.value = null;

    // Charger le cache actuel
    let cachedProducts = loadCache('products') || [];

    // Trouver le produit
    const index = cachedProducts.findIndex(p => p.id === product.value.id);

    if (index !== -1) {
      cachedProducts[index].stock = result.stock_after; // mise à jour du stock
    }

    // Sauvegarder le cache mis à jour
    saveCache('products', cachedProducts);

    // mettre aussi à jour l'affichage local
    product.value.stock = result.stock_after;

    toast.add({
      severity: 'success',
      summary: 'Stock retiré',
      detail: `Avant : ${result.stock_before} | Après : ${result.stock_after}`,
      life: 3000
    });

    sortieStockDialog.value = false;

  } catch (error) {
    console.error("Erreur sortie stock :", error);

    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: error.response?.data?.error || 'Erreur inconnue',
      life: 3000
    });
  }
}

// utilities
function formatPrice(price) { return price?.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ", "); }

function calculateDenfice(prixVente, prixAchat) {
  if (!prixAchat) return 0;
  return parseFloat((((prixVente - prixAchat) * 100) / prixAchat).toFixed(2));
}
function exportCSV() { dt.value?.exportCSV(); }
function sortProductsByDate() { products.value.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); }



const stockSummary = computed(() => {
  const products = stockFile.value?.total_products
  const now = new Date()
  const soonThreshold = 7
  
  let total_stock = stockFile.value?.total_stock || 0
  let total_lowStock = stockFile.value?.low_stock || 0
  let cout_total_acaht = stockFile.value?.cout_total_achat
  let cout_total_vente = stockFile.value?.cout_total_vente || 0
  let benifice_total =  stockFile.value?.potential_benefice
  let exchage_rate =  stockFile.value?.exchange_rate
  let expiredCount = stockFile.value?.product_expirate || 0
  let tvaCount = 0


  return {
    totalProducts: products,
    totalStock:total_stock,
    totalLowStock: total_lowStock,
    totalValueAchat: formatFullAmount(cout_total_acaht),
    totalValueVente: formatFullAmount(cout_total_vente),
    beneficeTotal: formatFullAmount(benifice_total),
    exchangeRate:exchage_rate,
    expiredCount,
    tvaCount,
  }
})

function formatCompactAmount(value) {
  return new Intl.NumberFormat('fr-FR', {
    notation: 'compact',
    compactDisplay: 'short',
    maximumFractionDigits: 1,
  }).format(value)
}

function formatFullAmount(value) {
  return new Intl.NumberFormat('fr-FR').format(value) + ' ' +
    (stockFile.value?.currency)
}
</script>



<template>

<div class="p-4 sm:p-6 lg:p-8 min-h-screen bg-slate-50">


  <!-- === TOOLBAR PRINCIPALE === -->
  <div class="toolbar-card mb-5">
    <Toolbar class="flex flex-wrap justify-between items-center gap-4 p-4 border-none bg-transparent">

      <!-- Boutons de gauche -->
      <template #start>
        <div class="flex flex-wrap gap-2">
          <Button
            label="Nouveau Produit"
            icon="pi pi-plus"
            class="btn-teal"
            @click="openNew"
          />
          <Button
            label="Nouvelle Catégorie"
            icon="pi pi-folder-plus"
            outlined
            class="btn-outline-teal"
            @click="categoryDialog = true"
          />
          <!-- Boutons de gauche 
          <Button
            label="Effacer"
            icon="pi pi-trash"
            severity="danger"
            outlined
            :disabled="!selectedProducts || !selectedProducts.length"
            @click="confirmDeleteSelected"
          />
          -->
        </div>
      </template>

      <!-- Boutons de droite -->
      <template #end>
        <div class="flex flex-wrap gap-2 justify-end">
          <Button
            icon="pi pi-refresh"
            label="Actualiser"
            outlined
            severity="secondary"
            @click="forceRefresh"
          />
          <Button
            :label="isGenerating ? 'Génération...' : 'Générer le rapport'"
            icon="pi pi-file-export"
            class="btn-teal"
            :loading="isGenerating"
            @click="downloadPDFProduct"
          />
          <Button
            v-if="userStatus != 'GESTIONNAIRE_STOCK'"
            label="Prix d'achat & Bénéfice"
            icon="pi pi-lock"
            severity="warning"
            outlined
            @click="openView"
          />
        </div>
      </template>

    </Toolbar>
  </div>

  <!-- === LOADING === -->
   <LoadingOverlay
      :loading="isLoading"
      message="Récupération de vos clients..."
    />
  <!-- === DATATABLE === -->
  <div class="table-card">
  <DataTable
    ref="dt"
    v-model:selection="selectedProducts"
    :value="filteredProducts"
    dataKey="id"
    :paginator="true"
    :rows="10"
    :filters="filters"
    responsiveLayout="scroll"
    :rowsPerPageOptions="[5, 10, 25]"
    currentPageReportTemplate="Affichage {first} à {last} sur {totalRecords} produits"
    paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
    class="custom-datatable"
  >

    <!-- === HEADER (Résumé + Filtres + Recherche) === -->
    <template #header>
      <div class="flex flex-col gap-5">

        <!-- Titre -->
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-lg bg-[#004D4A]/8 flex items-center justify-center">
            <i class="pi pi-calculator text-[#004D4A] text-sm"></i>
          </div>
          <h4 class="text-base sm:text-lg font-semibold text-slate-900 m-0">
            Gestion stock
          </h4>
        </div>
       
        <!-- Filtres -->
        <div class="flex flex-wrap gap-3 items-center">

          <Button
            label="Historique de stock"
            icon="pi pi-history"
            outlined
            severity="secondary"
            size="small"
            @click="openHistoryDialog"
          />

          <!-- Filtre utilisateur -->
          <Select
            v-model="selectedUserFilter"
            :options="allUsers.filter(u => u.status !== 'CAISSIER')"
            optionLabel="username"
            optionValue="id"
            placeholder="Filtrer par utilisateur"
            class="w-full sm:w-56"
            @change="getStockView"
            showClear
          >
            <template #option="slotProps">
              <div class="flex items-center justify-between w-full">
                <span>{{ slotProps.option.username }}</span>
                <span
                  class="px-2 py-0.5 rounded-full text-xs font-semibold"
                  :class="{
                    'bg-emerald-50 text-emerald-600': slotProps.option.status === 'ADMIN',
                    'bg-teal-50 text-[#004D4A]': slotProps.option.status === 'CAISSIER',
                    'bg-slate-100 text-slate-500': slotProps.option.status === 'GESTIONNAIRE_STOCK'
                  }"
                >
                  {{ slotProps.option.status }}
                </span>
              </div>
            </template>

            <template #selecteItem="slotProps">
              <div v-if="slotProps.value" class="flex items-center gap-2">
                <span>{{ slotProps.value.username }}</span>
                <span
                  class="px-2 py-0.5 rounded-full text-xs font-semibold"
                  :class="{
                    'bg-emerald-50 text-emerald-600': slotProps.value.status === 'admin',
                    'bg-teal-50 text-[#004D4A]': slotProps.value.status === 'user',
                  }"
                >
                  {{ slotProps.value.status }}
                </span>
              </div>
              <span v-else>Filtrer par utilisateur</span>
            </template>
          </Select>

          <!-- Filtre catégorie -->
          <Select
            v-model="selectedCategoryFilter"
            :options="[{ id: 'all', name: 'Tous' }, ...categorys]"
            optionLabel="name"
            optionValue="id"
            placeholder="Filtrer par catégorie"
            class="w-full sm:w-56"
            showClear
          />

          <!-- Recherche globale -->
          <span class="relative flex items-center w-full sm:w-64 ml-auto">
            <i class="pi pi-search absolute left-3 text-slate-400 text-sm pointer-events-none"></i>
            <InputText
              v-model="filters['global'].value"
              placeholder="Rechercher un produit..."
              class="w-full !pl-9 !py-2.5 !text-sm !rounded-xl !border-slate-200
                     focus:!border-[#004D4A] focus:!ring-[#004D4A]/10"
            />
          </span>

        </div>

         <!-- === RÉSUMÉ DU STOCK === -->
        <div class="summary-strip">
          <div class="summary-cell">
            <p class="summary-label">Total articles </p>
            <p class="summary-value">{{ stockSummary.totalProducts }}</p>
           
          </div>
          <div class="summary-cell">
            <p class="summary-label">Stock total</p>
            <p class="summary-value">{{ stockSummary.totalStock }}</p>
          </div>
          <div class="summary-cell">
            <p class="summary-label">articles faible stock</p>
            <p class="summary-value truncate" :title="stockSummary.totalLowStock">
              {{ stockSummary.totalLowStock }}
            </p>
          </div>
          <div class="summary-cell">
            <p class="summary-label">ARTICLES EXPIRATION PROCHE</p>
            <p class="summary-value summary-value--warning">{{ stockSummary.expiredCount }}</p>
          </div>
          <div class="summary-cell">
            <p class="summary-label">COÛT TOTAL (ACHAT)</p>
            <p class="summary-value "> {{ stockSummary.totalValueAchat }} </p>
          </div>
          <div class="summary-cell">
            <p class="summary-label">COÛT TOTAL (VENTE) </p>
            <p class="summary-value ">{{ stockSummary.totalValueVente }} </p>
          </div>
          <div class="summary-cell">
            <p class="summary-label">BÉNEFICE TOTAL</p>
            <p class="summary-value">{{ stockSummary.beneficeTotal }}</p>
          </div>
          <div class="summary-cell">
            <p class="summary-label">TAUX DE CHANGE </p>
            <p class="summary-value">1USD={{ stockSummary.exchangeRate }}CDF</p>
          </div>
        </div>
      </div>
    </template>

    <!-- === COLONNES (inchangées) === -->
    <Column selectionMode="multiple" style="width: 3rem" :exportable="false" />

    <Column field="name" header="Nom produit" sortable style="min-width: 12rem">
      <template #body="slotProps">
        <span class="font-semibold text-slate-800">{{ slotProps.data.name }}</span>
      </template>
    </Column>

    <Column field="price" header="Prix vente" sortable style="min-width: 8rem">
      <template #body="slotProps">
        <span class="font-semibold text-[#004D4A]">{{ formatPrice(slotProps.data.price) }}</span>
      </template>
    </Column>

    <Column
      v-if="isSecretValidatedForView"
      field="purchase_price"
      header="Prix achat"
      sortable
      style="min-width: 8rem"
    >
      <template #body="slotProps">{{ formatPrice(slotProps.data.purchase_price) }}</template>
    </Column>

    <Column field="currency" header="Devise" style="min-width: 6rem; text-align: center;">
      <template #body>
        <span class="text-xs font-semibold text-slate-500">
          {{ selectedUserProfile?.currency_preference || userProfile?.currency_preference || 'N/D' }}
        </span>
      </template>
    </Column>

    <Column
      v-if="isSecretValidatedForView"
      field=""
      header="Bénéfice"
      style="min-width: 6rem"
    >
      <template #body="slotProps">
        <span class="text-emerald-600 font-semibold">
          {{ calculateDenfice(slotProps.data.price, slotProps.data.purchase_price) }}%
        </span>
      </template>
    </Column>

    <Column field="stock" header="Stock" sortable style="min-width: 6rem">
      <template #body="{ data }">
        <span
          class="stock-badge"
          :class="data.stock < 10 ? 'stock-badge--low' : 'stock-badge--ok'"
        >
          <i :class="data.stock < 10 ? 'pi pi-exclamation-triangle' : 'pi pi-check-circle'" class="text-[10px]"></i>
          {{ data.stock }}
        </span>
      </template>
    </Column>
    
    <Column field="created_at" header="Date Ajout" sortable style="min-width: 10rem">
      <template #body="slotProps">{{ formatDate(slotProps.data.created_at) }}</template>
    </Column>

    <Column field="expiration_date" header="Date Exp" sortable style="min-width: 10rem">
      <template #body="slotProps">
        {{ formatDate(slotProps.data.expiration_date) }}
      </template>
    </Column>

    <Column field="tva" header="TVA 16 %" sortable style="min-width: 10rem">
      <template #body="slotProps">
        <span
          class="tva-badge"
          :class="slotProps.data.tva ? 'tva-badge--with' : 'tva-badge--without'"
        >
          {{ slotProps.data.tva ? 'Avec' : 'Sans' }}
        </span>
      </template>
    </Column>

    <Column header="Catégorie" sortable style="min-width: 10rem">
      <template #body="slotProps">
        <span class="text-slate-600">{{ slotProps.data.category_name || 'Aucune' }}</span>
      </template>
    </Column>

    <Column field="barcode" header="Code barre" sortable style="min-width: 10rem">
      <template #body="slotProps">
        <span class="font-mono text-xs text-slate-500">{{ slotProps?.data.barcode || 'N/A' }}</span>
      </template>
    </Column>

    <!-- === Actions === -->
    <Column header="Actions" style="min-width: 9rem">
      <template #body="slotProps">
        <div class="flex justify-center gap-1.5">
          <button class="action-btn action-btn--edit" @click="editProduct(slotProps.data)" title="Modifier">
            <i class="pi pi-pencil text-xs"></i>
          </button>
          <button class="action-btn action-btn--delete" @click="confirmDeleteProduct(slotProps.data)" title="Supprimer">
            <i class="pi pi-trash text-xs"></i>
          </button>
          <button class="action-btn action-btn--add" @click="openAjoutStock(slotProps.data)" title="Ajouter stock">
            <i class="pi pi-plus text-xs"></i>
          </button>
          <button class="action-btn action-btn--remove" @click="openSortieStock(slotProps.data)" title="Retirer stock">
            <i class="pi pi-minus text-xs"></i>
          </button>
        </div>
      </template>
    </Column>

  </DataTable>
</div>
        <!-- Dialogs -->
          
      <!-- Remplace uniquement ton <Dialog>. Aucun nouvel import, la logique est inchangée. -->
    <Dialog
      v-model:visible="productDialog"
      header="Informations du produit"
      modal
      :style="{ width: '95vw', maxWidth: '40rem' }"
      :breakpoints="{ '575px': '96vw' }"
      :draggable="false"
    >
      <div class="flex flex-col gap-6">

        <!-- ═════════ INFORMATIONS GÉNÉRALES ═════════ -->
        <section class="flex flex-col gap-4">
          <h3 class="m-0 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-color">
            <i class="pi pi-box text-primary"></i>
            Informations générales
          </h3>

          <div class="flex flex-col gap-4 sm:flex-row">
            <!-- Image -->
            <div class="flex shrink-0 flex-col items-center gap-2 sm:w-32">
              <label
                class="group relative flex size-28 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed border-surface-300 bg-surface-50 transition hover:border-primary hover:bg-primary/5 dark:border-surface-600 dark:bg-surface-800"
              >
                <img
                  v-if="imagePreview || product.image"
                  :src="imagePreview || product.image"
                  alt="Image du produit"
                  class="size-full object-cover"
                />
                <span v-else class="flex flex-col items-center gap-1 text-muted-color group-hover:text-primary">
                  <i class="pi pi-image text-2xl"></i>
                  <span class="text-xs">Ajouter</span>
                </span>

                <!-- Survol : changer l'image -->
                <span
                  v-if="imagePreview || product.image"
                  class="absolute inset-x-0 bottom-0 bg-black/55 py-1 text-center text-xs text-white opacity-0 transition group-hover:opacity-100"
                >
                  Changer
                </span>

                <input type="file" accept="image/*" class="hidden" @change="handleImageSelect" />
              </label>

              <Button
                v-if="imagePreview"
                label="Retirer"
                icon="pi pi-trash"
                severity="danger"
                text
                size="small"
                @click="removeProductImage"
              />
            </div>

            <!-- Nom + code-barres -->
            <div class="flex min-w-0 flex-1 flex-col gap-4">
              <div class="flex flex-col gap-2">
                <label class="text-sm font-medium">Nom du produit <span class="text-red-500">*</span></label>
                <InputText
                  v-model.trim="product.name"
                  :invalid="submitted && !product.name"
                  fluid
                  autofocus
                  placeholder="Nom du produit"
                />
                <small v-if="submitted && !product.name" class="text-red-500">
                  Le nom est obligatoire.
                </small>
              </div>

              <div class="flex flex-col gap-2">
                <label class="text-sm font-medium">Code-barres</label>
                <InputText
                  v-model.trim="product.barcode"
                  fluid
                  placeholder="Facultatif"
                />
              </div>
            </div>
          </div>
        </section>

        <Divider class="!my-0" />

        <!-- ═════════ PRIX ET FISCALITÉ ═════════ -->
        <section class="flex flex-col gap-4">
          <h3 class="m-0 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-color">
            <i class="pi pi-wallet text-primary"></i>
            Prix et fiscalité DGI
          </h3>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-2">
              <label class="text-sm font-medium">
                Prix de vente
                <span class="text-muted-color">({{ userProfile?.currency_preference || 'N/D' }})</span>
              </label>
              <InputNumber
                v-model="product.price"
                mode="decimal"
                :maxFractionDigits="2"
                locale="en-US"
                :useGrouping="false"
                fluid
              />
            </div>

            <div class="flex flex-col gap-2">
              <label class="text-sm font-medium">
                Prix d'achat
                <span class="text-muted-color">({{ userProfile?.currency_preference || 'N/D' }})</span>
              </label>
              <InputNumber
                v-model="product.purchase_price"
                mode="decimal"
                :maxFractionDigits="2"
                locale="en-US"
                :useGrouping="false"
                fluid
              />
            </div>

            <!-- TVA -->
            <div
              class="flex items-center justify-between gap-4 rounded-lg border border-surface-200 bg-surface-50 px-4 py-3 dark:border-surface-700 dark:bg-surface-800 sm:col-span-2"
            >
              <div class="min-w-0">
                <p class="m-0 text-sm font-semibold">TVA applicable</p>
                <p class="m-0 mt-0.5 text-xs text-muted-color">
                  Activer si le produit est soumis à la TVA
                </p>
              </div>
              <InputSwitch v-model="product.tva" @change="handleTvaChange" />
            </div>

            <!-- Groupe de taxation -->
            <div v-if="product.tva" class="flex flex-col gap-2 sm:col-span-2">
              <label for="tax_group" class="text-sm font-medium">Groupe de taxation DGI</label>
              <Select
                inputId="tax_group"
                v-model="product.tax_group"
                :options="taxGroups.filter(group => group.value !== 'A')"
                optionLabel="label"
                optionValue="value"
                placeholder="Choisir un groupe"
                fluid
              />
            </div>
          </div>
        </section>

        <Divider class="!my-0" />

        <!-- ═════════ STOCK ET CATÉGORIE ═════════ -->
        <section class="flex flex-col gap-4">
          <h3 class="m-0 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-color">
            <i class="pi pi-database text-primary"></i>
            Stock et catégorie
          </h3>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-2">
              <label class="text-sm font-medium">Stock</label>
              <InputNumber
                v-model="product.stock"
                :minFractionDigits="0"
                :maxFractionDigits="3"
                :useGrouping="false"
                fluid
              />
            </div>

            <div class="flex flex-col gap-2">
              <label class="text-sm font-medium">Catégorie</label>
              <Select
                v-model="product.category"
                :options="categorys"
                optionLabel="name"
                optionValue="id"
                placeholder="Choisir une catégorie"
                fluid
              />
            </div>

            <div class="flex flex-col gap-2 sm:col-span-2">
              <label class="text-sm font-medium">
                Date d'expiration <span class="text-muted-color">(facultatif)</span>
              </label>
              <Calendar
                v-model="product.expiration_date"
                date-format="yy-mm-dd"
                show-icon
                placeholder="Sélectionner une date"
                fluid
              />
            </div>
          </div>
        </section>

        <Divider class="!my-0" />

        <!-- ═════════ UNITÉS ═════════ -->
        <section class="flex flex-col gap-4">
          <h3 class="m-0 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-color">
            <i class="pi pi-sliders-h text-primary"></i>
            Unités de mesure
          </h3>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-2">
              <label class="text-sm font-medium">Type d'unité</label>
              <Select
                v-model="product.unit_type"
                :options="unitTypes"
                optionLabel="label"
                optionValue="value"
                placeholder="Type d'unité"
                fluid
                @change="handleUnitTypeChange"
              />
            </div>

            <div class="flex flex-col gap-2">
              <label class="text-sm font-medium">Unité de stockage</label>
              <Select
                v-model="product.stock_unit"
                :options="availableStockUnits"
                optionLabel="label"
                optionValue="value"
                placeholder="Choisir une unité"
                fluid
              />
            </div>

            <div class="flex flex-col gap-2">
              <label class="text-sm font-medium">Unité de vente</label>

              <!-- COUNT : même unité que le stockage -->
              <InputText
                v-if="product.unit_type === 'COUNT'"
                :modelValue="product.stock_unit"
                disabled
                fluid
              />

              <!-- Autres types : choix libre -->
              <Select
                v-else
                v-model="product.sale_unit"
                :options="availableStockUnits"
                optionLabel="label"
                optionValue="value"
                placeholder="Choisir une unité"
                fluid
              />
            </div>

            <div class="flex flex-col gap-2">
              <label class="text-sm font-medium">Quantité par prix</label>
              <InputNumber
                v-model="product.price_unit_quantity"
                :min="0.001"
                :maxFractionDigits="3"
                :useGrouping="false"
                fluid
              />
            </div>
          </div>
        </section>

      </div>

      <template #footer>
        <div class="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            label="Annuler"
            icon="pi pi-times"
            severity="secondary"
            outlined
            @click="hideDialog"
          />
          <Button
            label="Enregistrer"
            icon="pi pi-check"
            @click="saveProduct"
          />
        </div>
      </template>
    </Dialog>
    <!-- Delete Dialogs -->
    <Dialog v-model:visible="deleteProductDialog" :style="{ width: '90%', maxWidth: '450px' }" header="Confirm" :modal="true">
      <div class="flex items-center gap-4">
        <i class="pi pi-exclamation-triangle !text-3xl" />
        <span>Are you sure you want to delete <b>{{ product.name }}</b>?</span>
      </div>
      <template #footer>
        <Button label="No" icon="pi pi-times" text @click="deleteProductDialog = false" />
        <Button label="Yes" icon="pi pi-check" @click="deleteProduct" />
      </template>
    </Dialog>

    <Dialog v-model:visible="deleteProductsDialog" :style="{ width: '90%', maxWidth: '450px' }" header="Confirm" :modal="true">
      <div class="flex items-center gap-4">
        <i class="pi pi-exclamation-triangle !text-3xl" />
        <span>Are you sure you want to delete the selected products?</span>
      </div>
      <template #footer>
        <Button label="No" icon="pi pi-times" text @click="deleteProductsDialog = false" />
        <Button label="Yes" icon="pi pi-check" text @click="deleteSelectedProducts" />
      </template>
    </Dialog>

    <!-- Secret Dialog -->
 
  
    <SecretCodeDialog
    v-model:visible="secretDialog"
    title="Afficher le bénéfice"
    message="Entrez votre code secret pour afficher le bénéfice."
    @verified="verifySecret"
  />



    <!-- Dialog Nouvelle Catégorie -->
 <Dialog
  v-model:visible="categoryDialog"
  header="Gestion des Catégories"
  :modal="true"
  :style="{ width: '90%', maxWidth: '450px' }"
>
  <div class="flex flex-col gap-4">
    <!-- Ajout d'une nouvelle catégorie -->
    <div>
      <label class="block font-bold mb-2">Nom de la catégorie</label>
      <div class="flex items-center gap-2">
        <InputText
          v-model.trim="category.name"
          placeholder="Entrer une catégorie"
          :invalid="submittedCategory && !category.name"
          class="flex-1"
        />
        <Button label="Ajouter" icon="pi pi-check" @click="saveCategory" />
      </div>
      <small v-if="submittedCategory && !category.name" class="text-red-500 text-sm">
        Nom requis.
      </small>
    </div>

    <Divider />

    <!-- Liste des catégories existantes -->
    <div>
      <h4 class="text-lg font-semibold mb-2">Catégories existantes</h4>

      <div v-if="categorys.length === 0" class="text-gray-500 text-sm">
        Aucune catégorie enregistrée.
      </div>

      <ul class="divide-y divide-gray-200 max-h-60 overflow-y-auto">
        <li
          v-for="cat in categorys"
          :key="cat.id"
          class="flex justify-between items-center py-2"
        >
          <span>{{ cat.name }}</span>
          <Button
            icon="pi pi-trash"
            severity="danger"
            text
            rounded
            @click="confirmDeleteCategory(cat)"
          />
        </li>
      </ul>
    </div>
  </div>

  <!-- Footer -->
  <template #footer>
    <Button label="Fermer" icon="pi pi-times" text @click="categoryDialog = false" />
  </template>
</Dialog>


  <!-- Dialog confirmation suppression -->
  <Dialog
    v-model:visible="deleteCategoryDialog"
    header="Confirmer la suppression"
    :modal="true"a
    :style="{ width: '90%', maxWidth: '350px' }"
   >
    <div class="flex items-center gap-3">
      <i class="pi pi-exclamation-triangle text-yellow-500 text-3xl"></i>
      <span>Supprimer la catégorie <b>{{ categoryToDelete?.name }}</b> ?</span>
    </div>
    <template #footer>
      <Button label="Annuler" icon="pi pi-times" text @click="deleteCategoryDialog = false" />
      <Button label="Supprimer" icon="pi pi-check" severity="danger" @click="removeCategory" />
    </template>
  </Dialog>


 <!-- Dialog add stock -->
 <Dialog v-model:visible="ajoutStockDialog" :style="{ width: '90%', maxWidth: '450px' }" header="Ajouter du stock" modal>
    <div class="flex flex-col gap-4">
        <div>
          <label class="block font-bold mb-2"> Code Barre:   {{ product.barcode || 'N/A'}} </label>
        </div>
        <div>
          <label class="block font-bold mb-2"> Produit:   {{ product.name}} </label>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
           <label class="block font-bold mb-2"> Stock</label>
            <div>
              {{ product.stock }}
            </div>
          </div>
          <div>
              <label class="block font-bold mb-2">Quantité à ajouter</label>
             <InputNumber v-model="stockQuantity" placeholder="Quantité" />

            <label for=" blocj font-bold mb-3"> Motif</label>
            <InputText v-model="motif" placeholder="motif"/>
          </div>
      
        </div> 
    </div>

    <template #footer>
        <Button label="Annuler" class="p-button-text" @click="ajoutStockDialog = false" />
        <Button label="Ajouter" @click="addStockToProduct" />
    </template>
</Dialog>

 <Dialog v-model:visible="sortieStockDialog" :style="{ width: '90%', maxWidth: '450px' }" header="stortie du stock" modal>
    <div class="flex flex-col gap-4">
        <div>
          <label class="block font-bold mb-2"> Code Barre:   {{ product.barcode || 'N/A'}} </label>
        </div>
        <div>
          <label class="block font-bold mb-2"> Produit:   {{ product.name}} </label>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
           <label class="block font-bold mb-2"> Stock</label>
            <div>
              {{ product.stock }}
            </div>
          </div>

          <div>
              <label class="block font-bold mb-2">Quantité à sortire</label>
             <InputNumber v-model="stockQuantity" placeholder="Quantité" />

            <label for=" blocj font-bold mb-3"> Motif</label>
            <InputText v-model="motif" placeholder="motif"/>
          </div>

        </div>
        
    </div>

    <template #footer>
        <Button label="Annuler" class="p-button-text" @click="ajoutStockDialog = false" />
        <Button label="Appliquée" @click="subtraStock" />
    </template>
</Dialog>


<Dialog
  v-model:visible="historyDialog"
  header="Historique des stocks"
  :modal="true"
  :style="{ width: '90%', maxWidth: '700px' }"
  :closable="true"
>



  <DataTable 
    :value="filtedHistory" 
    stripedRows 
    scrollable 
    :scrollHeight="'400px'"
    tableStyle="min-width: 50rem; text-align: center;"
    class="history-table"
    :loading="loadingHistory"
    :filters="filetersHistoy"
  >
  <template #header>
    <div class="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 w-full">
      
      <!-- Barre de recherche -->
      <div class="relative flex items-center w-full sm:w-64">

        <InputText
          v-model="filetersHistoy['global'].value"
          placeholder="Rechercher..."
          class="w-full pl-9 py-2 text-sm sm:text-base focus:pl-3 transition-all duration-200"
        />
      </div>

      <!-- Filtres de date -->
      <div class="flex gap-3 items-center">
        <Calendar v-model="startDate" placeholder="Date début" date-format="yy-mm-dd" show-icon />
        <Calendar v-model="endDate" placeholder="Date fin" date-format="yy-mm-dd" show-icon />
        <Button label="Réinitialiser" icon="pi pi-refresh" class="p-button-outlined" @click="resetDates" />
      </div>
      
    </div>

  </template>

  <template #loading>
    <div class="flex justify-center items-center p-4">
      <ProgressSpinner />
      <span class="ml-2">Chargement...</span>
    </div>
  </template>

    <Column field="product_name" header="Produit"  style="text-align: center;"></Column>
    <Column field="previous_stock" header="Stock avant"  style="text-align: center;"></Column>
    <Column field="quantity_added" header="Quantité "  style="text-align: center;"></Column>
     <Column field="status" header="Status" sortable style="text-align: center;">
     <template #body="slotProps"> 
        <span
          class="px-2 py-1 rounded text-white text-xs whitespace-nowrap"
          :class="slotProps.data.status === 'SORTIE' ? 'bg-yellow-600' : 'bg-green-500'"
        >
        {{ slotProps.data.status }}

        </span>
     </template>
     
     </Column>
    <Column field="new_stock" header="Stock après"  style="text-align: center;"></Column>
    <Column field="added_by_name" header="Fait par" style="text-align: center;"></Column>
    <Column field="motif" header="Motif" style="text-align: center;"></Column>
    <Column field="created_at" header="Date" sortable style="text-align: center;">
      <template #body="slotProps">
        {{ formatDate(slotProps.data.created_at) }}
      </template>
    </Column>
    <Column header="Action">
    <template #body="slotProps">
        <Button
          icon="pi pi-trash"
          rounded
          outlined
          severity="danger"
           @click="confirmDeleteHisto(slotProps.data)"
        />
    </template>
    </Column>
  </DataTable>

<template #footer>
<Button label="Télécharger PDF"  severity="info" icon="pi pi-file-pdf " class="p-button-success" @click="downloadPDFHistory" />
<Button label="Fermer" icon="pi pi-times" text @click="historyDialog = false" /> </template>

</Dialog>

  <Dialog
    v-model:visible="histoDeleteDialog"
    header="Confirmer la suppression"
    :modal="true"
    :style="{ width: '90%', maxWidth: '350px' }"
   >
    <div class="flex items-center gap-3">
      <i class="pi pi-exclamation-triangle text-yellow-500 text-3xl"></i>
      <span>Supprimer l'historique <b>{{ categoryToDelete?.name }}</b> ?</span>
    </div>
    <template #footer>
      <Button label="Annuler" icon="pi pi-times" text @click="histoDeleteDialog = false" />
      <Button label="Supprimer" icon="pi pi-check" severity="danger" @click="deleteHisto" />
    </template>
  </Dialog>

  </div>
  

</template>

<style scoped>


.toolbar-card {
    background-color: #fff;
    border-radius: 16px;
    border: 1.5px solid #f1f5f9;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
}

.loading-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 4rem 0;
}

.table-card {
    background-color: #fff;
    border-radius: 16px;
    border: 1.5px solid #f1f5f9;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
    padding: 1.25rem;
    overflow-x: auto;
}

/* Boutons custom */
.btn-teal {
    background-color: #004D4A !important;
    border-color: #004D4A !important;
}
.btn-teal:hover {
    background-color: #006660 !important;
    border-color: #006660 !important;
}

.btn-outline-teal {
    color: #004D4A !important;
    border-color: #004D4A !important;
}
.btn-outline-teal:hover {
    background-color: rgba(0, 77, 74, 0.06) !important;
}

/* Stock badge */
.stock-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.25rem 0.65rem;
    border-radius: 20px;
    font-size: 0.75rem;
    font-weight: 700;
}

.stock-badge--ok {
    background-color: #ecfdf5;
    color: #059669;
}

.stock-badge--low {
    background-color: #fef2f2;
    color: #dc2626;
}

/* TVA badge */
.tva-badge {
    display: inline-flex;
    padding: 0.25rem 0.75rem;
    border-radius: 20px;
    font-size: 0.75rem;
    font-weight: 700;
}

.tva-badge--with {
    background-color: #ecfdf5;
    color: #059669;
}

.tva-badge--without {
    background-color: #fffbeb;
    color: #d97706;
}

/* Action buttons */
.action-btn {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1.5px solid transparent;
    cursor: pointer;
    transition: all 0.15s ease;
}

.action-btn--edit {
    background-color: #f0faf9;
    color: #004D4A;
    border-color: rgba(0, 77, 74, 0.15);
}
.action-btn--edit:hover {
    background-color: #004D4A;
    color: #fff;
}

.action-btn--delete {
    background-color: #fef2f2;
    color: #dc2626;
    border-color: #fecaca;
}
.action-btn--delete:hover {
    background-color: #dc2626;
    color: #fff;
}

.action-btn--add {
    background-color: #ecfdf5;
    color: #059669;
    border-color: #a7f3d0;
}
.action-btn--add:hover {
    background-color: #059669;
    color: #fff;
}

.action-btn--remove {
    background-color: #fffbeb;
    color: #d97706;
    border-color: #fde68a;
}
.action-btn--remove:hover {
    background-color: #d97706;
    color: #fff;
}

/* DataTable header/cells refinement */
.custom-datatable :deep(.p-datatable-thead > tr > th) {
    background-color: #f8fafc;
    color: #64748b;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    border-color: #f1f5f9;
}

.custom-datatable :deep(.p-datatable-tbody > tr) {
    border-bottom: 1px solid #f8fafc;
}

.custom-datatable :deep(.p-datatable-tbody > tr:hover) {
    background-color: #f8fafc;
}

.custom-datatable :deep(.p-paginator) {
    background-color: transparent;
    border-top: 1px solid #f1f5f9;
    margin-top: 0.5rem;
    padding-top: 1rem;
}







/* Responsive adjustments */
@media (max-width: 640px) {
  .p-button {
    width: 100%;
  }
  .p-datatable th, .p-datatable td {
    font-size: 0.85rem;
    padding: 0.4rem 0.5rem;
  }
}

/* Réduction de la hauteur des lignes */
.history-table .p-datatable-tbody > tr > td {
  padding: 0.25rem 0.5rem; /* réduit la hauteur des lignes */
  vertical-align: middle;  /* centre verticalement le contenu */
}

.history-table .p-datatable-thead > tr > th {
  text-align: center;       /* centre les en-têtes */
}



.summary-strip {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  border-top: 1px solid #e5e7eb;
  border-left: 1px solid #e5e7eb;
  border-radius: 10px;
  overflow: hidden;
}

@media (min-width: 640px) {
  .summary-strip {
    grid-template-columns: repeat(4, 1fr);
  }
}

@media (min-width: 1024px) {
  .summary-strip {
    grid-template-columns: repeat(8, 1fr);
    border-radius: 0;
    border-left: none;
    border-right: none;
    padding: 14px 0;
  }
}

.summary-cell {
  padding: 12px 16px;
  border-right: 1px solid #e5e7eb;
  border-bottom: 1px solid #e5e7eb;
}

@media (min-width: 1024px) {
  .summary-cell {
    border-bottom: none;
    padding: 0 18px;
  }
  .summary-cell:first-child {
    padding-left: 0;
  }
  .summary-cell:last-child {
    border-right: none;
    padding-right: 0;
  }
}

.summary-label {
  font-size: 9.5px;
  font-weight: 500;
  color: #9ca3af;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  margin: 0 0 4px;
}

.summary-value {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  margin: 0;
  line-height: 1.2;
  letter-spacing: -0.2px;
}

.summary-value--warning {
  color: #b45309;
}

.summary-value--danger {
  color: #b91c1c;
}
</style>
