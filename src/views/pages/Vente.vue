

<script setup>
      import { clientInvoiceAPI, createCustomer, createInvoiceAPI, fetchCustomer, fetchProduits, fetchUserProfilById } from '@/service/Api';

import {
  getFiscalConfigurations,
  getFiscalError,
  normalizeInvoice
} from '@/service/FiscalService';

import { clearCache, loadCache, saveCache } from '@/utils/cache';
import { useToast } from 'primevue/usetoast';
import { computed, onMounted, ref, shallowRef, watch } from 'vue';

const fiscalConfigActive = ref(false);
const fiscalChecking = ref(false);
const fiscalNormalizing = ref(false);
const fiscalConfirmed = ref(false);
const fiscalData = ref(null);

const paymentMethod = ref('CASH')
const paymentReference = ref('');

const paymentMethods = [
  { label: 'Espèces',      value: 'CASH',   icon: 'pi pi-money-bill' },
  { label: 'Mobile Money', value: 'MOBILE_MONEY', icon: 'pi pi-mobile' },
  
]
function selectPaymentMethod(method){
   paymentMethod.value = method
    console.log('Methode :', paymentMethod.value)

    if (method === 'MOBILE_MONEY') {
        amountPaid.value = finalTotal.value;
        change.value = 0;
    }else{
      amountPaid.value = 0;
      paymentReference.value = '';
    }
}

const products = shallowRef([]);
const loadingProducts = ref(false)
const refreshingProducts = ref(false) 
const selectedProducts = ref([]);

const filters = ref({
   global: { value: null, matchMode: 'contains' }
});

const invoiceItems = ref([]);


const totalAmount = computed(() => {
   return invoiceItems.value.reduce((sum, item) => sum + item.price * item.quantity, 0);
});

 const amountPaid = ref(null);

const change = ref(0)

const tva_pro = ref(0);

const userProfile = ref(null);
const search = ref('');

const toast = useToast();

const barcodeSearch = ref('');


const availablePrinters = ref([]);
const selectedPrinter = ref(null);
const qzDetected = ref(false);

const pendingInvoices = ref([]);
const showPendingDialog = ref(false);

const showInvoiceDialog =ref(false);
let lastInvoice = null; // pour stocker la facture pendant un  moment
const invoicePdfId = null;
const showCancelConfirm = ref(false);

const customers = ref([]);
const clientName = ref('');
const clientPhone = ref('');
const clientLastName = ref('');
const clientInfo = ref('');
const clientSexe = ref(null);
const selectedCustomer = ref(null);

const isNewCustomer = ref(false)
const customer = ref(false);
const showPointsDialog = ref(false);
const pointsToUse = ref(0)

const enteredCardNumber = ref('')

const pointsDiscount = ref(0);
const discountValueInput = ref(0)
const ptsUsed = ref(0);
const finalTotal = computed(() => {
  return Math.max(0, totalAmount.value - pointsDiscount.value)
})
const customerSexe = [
    {label:'M',value:'M'},
    {label:'F', value:'F'}
]




const pendingCount = computed(() => pendingInvoices.value.length);

  onMounted(async () => {
    await loadProduct();
    await fetchUserProfl();
    await getCustomers();
     
      
  });


 function generateInvoiceNumber() {
    const now = new Date();
    const pad = (n, size = 2) => String(n).padStart(size, '0');

    const random = Math.floor(Math.random() * 100000)
        .toString()
        .padStart(5, '0');

    return (
        now.getFullYear() +
        pad(now.getMonth() + 1) +
        pad(now.getDate()) +
        pad(now.getHours()) +
        pad(now.getMinutes()) +
        pad(now.getSeconds()) +
        random
    );
}



  async function getCustomers(){
    const response = await fetchCustomer();
    customers.value = response;
  }


const filteredProducts = computed(() => {
  let result = products.value;

  // Recherche générale par nom ou code-barres
  const query = filters.value.global.value?.trim().toLowerCase();

  if (query) {
    result = result.filter(p =>
      p.name?.toLowerCase().includes(query) ||
      p.barcode?.toString().toLowerCase().includes(query)
    );
  }

  // Recherche spécifique par code-barres
  const barcode = barcodeSearch.value?.trim();

  if (barcode) {
    result = result.filter(p =>
      p.barcode?.toString().includes(barcode)
    );
  }

  return result;
});


function exchangeRate(value){
    const rate = Number(userProfile.value?.exchange_rate || 1);
    const currency = userProfile.value?.currency_preference;
    if(currency ==="CDF"){
      return `${(value / rate).toFixed(2)} USD`;
    }
    if(currency ==="USD"){
      return `${(value * rate).toFixed(2)} CDF`;
    }

    return value;
}


async function searchCustomerByPhone(){
  if(!clientPhone.value) return
  try{

    const found = customers.value.find(
      c => c.phone_number === clientPhone.value
    )

    if(found){
      if(found.sexe == 'M'){
          clientName.value ='Mr '+found.name;
      } else{
          clientName.value ='Mme '+found.name;
      }
      selectedCustomer.value = found
       
      clientInfo.value = found.balance_point +'Pts'+'-'+found.total_value_points+userProfile?.value.currency_preference
      clientLastName.value = found.las_name;
      clientSexe.value = found.sexe
      isNewCustomer.value = false
      customer.value = true
      
    
      toast.add({
        severity: 'success',
        summary: 'Client trouvé',
        detail: 'Client chargé automatiquement',
        life: 2000
      })

    }else{
      selectedCustomer.value = null;
      isNewCustomer.value = true;
      customer.value = false;
      clientName.value = ''
      clientLastName.value = ''
      clientSexe.value = null
      
      toast.add({
        severity: 'warn',
        summary: 'Nouveau client',
        detail: 'Client non enregistré',
        life: 2000
      })
    }

  }catch(error){
    console.error(error)
  }
}


function applyPointsDiscount(){
  
  if(!selectedCustomer.value || !userProfile.value) return

  if(!enteredCardNumber.value){
    toast.add({
      severity: 'warn',
      summary: 'Attention',
      detail: 'Veuillez entrer le numéro de la carte.',
      life: 3000
    })
    return;
  }
  if(enteredCardNumber.value !== selectedCustomer.value.loyalty_card_number){
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Numéro de carte invalide.',
      life: 3000
    })
    enteredCardNumber.value = '';
    return;

  }


  let value = discountValueInput.value

  if(value <= 0) return

  const maxValue = selectedCustomer.value.balance_point * userProfile.value.point_output

  value = Math.min(value, maxValue)
  
   ptsUsed.value =
    Math.ceil(value / userProfile.value.point_output)

  pointsDiscount.value = value

  console.log('Points utilisés :', ptsUsed.value)
  console.log('Réduction :', value)
  console.log('Total final :', finalTotal.value)
  console.log('point discount :', pointsDiscount.value)

  showPointsDialog.value = false;
}






async function saveNewCustomer(){

  if(!clientName.value || !clientPhone.value ){
    toast.add({
      severity: 'warn',
      summary: 'Champs requis',
      detail: 'Nom et téléphone obligatoires',
      life: 2000
    });
    return null;
  }

  try{

    const payload = {
      name : clientName.value,
      last_name: clientLastName.value,
      email: null,
      sexe: clientSexe.value,
      phone_number: clientPhone.value,
      created_by: localStorage.getItem('id')
    }

    await createCustomer(payload);
    toast.add({
        severity: 'success',
        summary: 'Client trouvé',
        detail: 'Client ajoutée',
        life: 2000
      })

    isNewCustomer.value = false;
    customer.value = false;
    
  }catch(error){
    console.error("error pour le client:",error)
  }

}


watch(barcodeSearch, (newValue) => {
  if (!newValue) return;

  const product = products.value.find(p => String(p.barcode) === String(newValue));
  
  if (product) {
    addToInvoice(product);  // ajoute automatiquement au panier
    barcodeSearch.value = ''; // réinitialise la barre de recherche
  }
});

watch(amountPaid, (newValue) => {
    const paid = parseFloat(newValue) || 0;
    if(paid > totalAmount.value){
        change.value = paid - totalAmount.value ;
    }else if(finalTotal.value != 0){
       change.value = paid - finalTotal.value;
    }
    
    
});

function onInput(event) {
    const paid = parseFloat(event.value) || 0;
    change.value = paid - totalAmount.value + pointsDiscount.value;  
}

let productsInflight = null;
let productsController = null;


async function loadProduct() {
    if (productsInflight) return productsInflight;

    productsInflight = (async () => {
        const userId = localStorage.getItem('id');
        const cached = loadCache('products');
        const hasCache = Array.isArray(cached) && cached.length > 0;

        // 1) Affichage instantané depuis le cache
        if (hasCache) {
            products.value = cached;
            refreshingProducts.value = true;
        } else {
            loadingProducts.value = true;
        }

        // 2) Rafraîchissement réseau (prix, stock, nouveaux produits)
        productsController?.abort();
        productsController = new AbortController();

        try {
            const data = await fetchProduits(userId, {
                signal: productsController.signal,
                // Sans cache : on affiche la 1re page tout de suite
                onFirstPage: (items) => {
                    if (!hasCache) {
                        products.value = items;
                        loadingProducts.value = false;
                    }
                },
            });

            products.value = data;

            try {
                saveCache('products', data);
            } catch (e) {
                console.warn('Cache produits non enregistré', e); // localStorage plein
            }
        } catch (error) {
            if (error?.code === 'ERR_CANCELED') return;
            console.error('There was a problem with the fetch operation:', error);
        } finally {
            loadingProducts.value = false;
            refreshingProducts.value = false;
            productsInflight = null;
        }
    })();

    return productsInflight;
}

async function fetchUserProfl(){
      const userId = localStorage.getItem('id');
      try{
        const result = await fetchUserProfilById(userId);
        userProfile.value = Array.isArray(result) ? result[0] : result;
      } catch(error){
        console.error('Erreur lors du chargement du profile utilisateur', error);
      }
}


function refreshPage() {
        loadProduct();
    }

function formatPrice(value) {
        return Number(value).toLocaleString('fr-CD');
}


function updateQuantity(item, quantity) {
        if (quantity < 1){
          item.quantity = 1;
        }else{
           item.quantity = quantity;
        }
        updateTotal();
}


async function forceRefreshProducts() {
  try {
    clearCache('products');

    const userId = localStorage.getItem('id');
    const fetchedProducts = await fetchProduits(userId);
    products.value = fetchedProducts;
    saveCache('products', fetchedProducts);
    toast.add({
      severity: 'success',
      summary: 'Produits mis à jour',
      detail: 'Les produits ont été rechargés depuis l’API.',
      life: 3000,
    });

  } catch (error) {
    console.error('Erreur lors de l’actualisation :', error);
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Impossible de recharger les produits.',
      life: 3000,
    });
  }
}

function removeFromInvoice(productId){
        invoiceItems.value = invoiceItems.value.filter(item => item.product.id !== productId);
        updateTotal();
}

// fajouter le produit a la facture 
function addToInvoice(product) {
    // Vérifier le stock disponible
    if (product.stock < 1) {
        toast.add({
            severity: 'error',
            summary: 'Stock insuffisant',
            detail: `Le produit "${product.name}" est en rupture de stock.`,
            life: 5000
        });
        return;
    }

    const existing = invoiceItems.value.find(item => item.product.id === product.id && !item.is_gift)

    if (existing) {
        // Vérifier que la quantité totale n'excède pas le stock
        if (existing.quantity + 1 > product.stock) {
            toast.add({
                severity: 'error',
                summary: 'Stock insuffisant',
                detail: `Impossible d'ajouter plus de "${product.name}" (stock disponible: ${product.stock}).`,
                life: 5000
            });
            return;
        }
        existing.quantity += 1;
    } else {
        invoiceItems.value.push({
            product: product,
            quantity: 1,
            price: product.price,
            purchase_price: product.purchase_price,
            tva:product.tva
            
        });
    }

    updateTotal();
}

function addGiftToInvoice(product){
  if(product.stock < 1){
    toast.add({
      severity: 'error',
      summary: 'Stock insuffisant',
      detail: `Le produit "${product.name}" est en rupture de stock.`,
      life: 5000
    });
    return;
  }
  
  const existing = invoiceItems.value.find(
    item => item.product.id === product.id && item.is_gift
  )
  if(existing){

    if(existing.quantity + 1 > product.stock){
      toast.add({
        severity: 'error',
        summary: 'Stock insuffisant',
        detail: `Impossible d'ajouter plus de "${product.name}" (stock disponible: ${product.stock}).`,
        life: 5000
      });
      return
    }
    existing.quantity += 1;
  }else{
    invoiceItems.value.push({
      product:product,
      quantity:1,
      price:0,
      purchase_price:product.purchase_price,
      tva:false,
      is_gift:true
    })
  }
  updateTotal();
}



function updateTotal(){
    totalAmount.value = invoiceItems.value.reduce((sum, item) => {
        return sum + item.quantity * item.price;
    }, 0);

    const totalWithTva = invoiceItems.value
      .filter(item => item.tva === true)
      .reduce((sum, item) => sum + item.quantity * item.price, 0);

    console.log('produits avec tva', totalWithTva);
    tva_pro.value = totalWithTva * 0.16;       
}


function calculateInvoiceTva(invoiceItems) {
    if (!invoiceItems || !invoiceItems.length) return 0;

    return invoiceItems
        .map(item => {
            const product = products.value.find(p => p.id === item.product); // récupère le produit réel
            if (!product) return 0;
            return (product.tva ? item.quantity * item.price * 0.16 : 0);
        })
        .reduce((sum, val) => sum + val, 0);
}


  
watch(amountPaid, () => {
  calculateChange();
});

function calculateChange() {
    const paid = Number(amountPaid.value) || 0;
    const total = Number(totalAmount.value) || 0;
    if(paid > total ){
      change.value = paid - total;
    }else if( finalTotal.value != 0 ){
      change.value = paid - finalTotal.value;
    }else{
        change.value = 0;
    }
   
}

    const verifierStockProduits = () => {
        const produitsInsuffisants = invoiceItems.value.filter(item => {
            return item.product.stock < item.quantity;
        });

        if (produitsInsuffisants.length > 0) {
            const noms = produitsInsuffisants.map(item => {
                return `'${item.product.name}' (stock: ${item.product.stock}, demandé: ${item.quantity})`;
            }).join(', ');

            toast.add({
                severity: 'error',
                summary: 'Stock insuffisant',
                detail: `Stock insuffisant pour ${noms}`,
                life: 5000
            });
            return false;
        }

        return true;
};


async function createInvoice(){
      const invoiceNumber =  generateInvoiceNumber()
      const finalTotal = totalAmount.value - pointsDiscount.value;

      if (finalTotal > 0 && amountPaid.value < finalTotal) {
        toast.add({
            severity: 'warn',
            summary: 'Paiement insuffisant',
            detail: 'Le montant payé est inférieur au montant dû.',
            life: 3000
        })
        return
    }
    if (invoiceItems.value.length == 0) {
        toast.add({
            severity: 'warn',
            summary: 'Facture vide',
            detail: 'La facture est vide',
            life: 3000
        });
        return;
    }



        change.value =amountPaid.value - finalTotal

        if (!verifierStockProduits()) {
        return; // Stoppe la création si stock insuffisant
        }
        if(!clientName.value || clientName.value.trim() ==''){
          clientName.value = 'Client Dievers'
        }

        const invoiceData = {

            client_name :clientName.value,

            total_amount: totalAmount.value,

            amount_paid:amountPaid.value,
            
            cashier:localStorage.getItem('id'),
            change:change.value,
            
            items:invoiceItems.value.map(item => ({
                product: item.product.id,
                quantity: item.quantity,
                price: item.price,
                purchase_price: item.purchase_price,
                is_gift:item.is_gift
            })),
          customer: selectedCustomer.value?.id || null,
          points_used : ptsUsed.value,
          points_discount : pointsDiscount.value,
          customer_points: selectedCustomer.value?.balance_point || null,
          invoice_number:invoiceNumber,
          payment_method: paymentMethod.value,
          payment_reference: paymentReference.value,
        };

       console.log('invoices data:',invoiceData)

        try{ 
           const response =  await createInvoiceAPI(invoiceData);

           console.log("===== response ==== invoice")
           console.log(response)
            saveCache('Invoices',invoiceData);

            toast.add({ severity: 'success', summary: 'Facture créée', detail: 'Paiement effectué et facture enregistrée.', life: 3000 });

            const savedInvoice = response?.data ?? response;

            lastInvoice = {
                ...invoiceData,
                ...savedInvoice,
                id: savedInvoice.id,
                items: invoiceData.items
            };

            console.log("Facture enregistrée :", lastInvoice);

            fiscalConfirmed.value = false;
            fiscalData.value = null;

            // Vérifier si la fiscalisation est activée
            await checkFiscalConfiguration();

            // Afficher le dialogue adapté
            showInvoiceDialog.value = true;

             invoiceItems.value = [];
             totalAmount.value = 0;

             amountPaid.value = 0;

            change.value = 0;
            tva_pro.value=0

            clientName.value = '';
            clientPhone.value ='';
            customer.value = false;

            ptsUsed.value = 0;
            pointsDiscount.value = 0;

            await getCustomers();
   
        }catch (error) {
                console.error('Erreur lors de la création de la facture :', error);
                if (error.response && error.response.data) {
                    console.error('Détails de l’erreur :', error.response.data);
            }
      }
}

// verificcation de la fiscalisation
async function checkFiscalConfiguration() {
    fiscalChecking.value = true;

    try {
        const response = await getFiscalConfigurations();

        const data = response.data;
        const configurations = Array.isArray(data)
            ? data
            : (data.results || []);

        fiscalConfigActive.value = configurations.some(
            config => config.is_active === true
        );

    } catch (error) {
        console.error("Erreur récupération configuration fiscale :", error);

        fiscalConfigActive.value = false;

        toast.add({
            severity: 'warn',
            summary: 'Configuration fiscale',
            detail: 'Impossible de vérifier la configuration fiscale. La facture reste enregistrée.',
            life: 5000
        });

    } finally {
        fiscalChecking.value = false;
    }
}

// normalisation de la facture 
async function onNormalizeSelected() {
    if (!lastInvoice?.id) {
        toast.add({
            severity: 'error',
            summary: 'Erreur',
            detail: "Identifiant de facture introuvable.",
            life: 4000
        });
        return;
    }

    fiscalNormalizing.value = true;

    try {
        const result = await normalizeInvoice(lastInvoice.id);
        console.log("reponse :", result);
        if (
            result.success === true &&
            result.status === 'CONFIRMED'
        ) {
            fiscalConfirmed.value = true;

            // Récupérer les données DGI retournées
            const dgi = result.dgi || {};
            const dgiResponse = dgi.dgi_response || {};

            fiscalData.value = {
                uid: dgi.dgi_uid || dgiResponse.uid || null,
                nim: dgiResponse.nim || null,
                qrCode: dgiResponse.qrCode || null,
                codeDEFDGI: dgiResponse.codeDEFDGI || null,
                counters: dgiResponse.counters || null,
                dateTime: dgiResponse.dateTime || null
            };

            // Ajouter les données fiscales à la facture à imprimer
            lastInvoice = {
                ...lastInvoice,
                dgi_confirmed: true,
                dgi_uid: fiscalData.value.uid,
                dgi_nim: fiscalData.value.nim,
                dgi_qr_code: fiscalData.value.qrCode,
                dgi_code_def: fiscalData.value.codeDEFDGI,
                dgi_counters: fiscalData.value.counters,
                dgi_datetime: fiscalData.value.dateTime
            };

            toast.add({
                severity: 'success',
                summary: 'Facture fiscalisée',
                detail: 'La facture a été confirmée avec succès par la DGI.',
                life: 5000
            });

        }

    } catch (error) {
        console.error('Erreur normalisation DGI :', error);

        toast.add({
            severity: 'error',
            summary: 'Échec de normalisation',
            detail: getFiscalError(error),
            life: 6000
        });

    } finally {
        fiscalNormalizing.value = false;
    }
}
// generer le qr code

function generateEscPosQRCode(value) {
    if (!value) return '';

    const bytes = Array.from(new TextEncoder().encode(value));

    const command = (...values) =>
        String.fromCharCode(...values);

    // Initialisation du QR Code
    let qr = command(
        0x1D, 0x28, 0x6B,
        0x04, 0x00,
        0x31, 0x41, 0x32, 0x00
    );

    // Taille du QR Code
    qr += command(
        0x1D, 0x28, 0x6B,
        0x03, 0x00,
        0x31, 0x43, 0x06
    );

    // Niveau de correction d'erreur
    qr += command(
        0x1D, 0x28, 0x6B,
        0x03, 0x00,
        0x31, 0x45, 0x30
    );

    // Stockage des données
    const length = bytes.length + 3;

    qr += command(
        0x1D, 0x28, 0x6B,
        length & 0xFF,
        (length >> 8) & 0xFF,
        0x31, 0x50, 0x30
    );

    qr += command(...bytes);

    // Impression du QR Code
    qr += command(
        0x1D, 0x28, 0x6B,
        0x03, 0x00,
        0x31, 0x51, 0x30
    );

    return qr;
}

// annuler la facture 
function confirmCancelInvoice(){
  showCancelConfirm.value = true;
}

function cancelInvoiceConfirmed(){
 

  invoiceItems.value = [];
  clientName.value = '';
  amountPaid.value = null;
  totalAmount.value = 0;
  change.value = 0;
  tva_pro.value = 0;
  barcodeSearch.value = '';
  clientPhone.value = '';
  clientInfo.value = '';

 showCancelConfirm.value = false;

  toast.add({
    severity: 'success',
    summary: 'Facture annulée',
    life: 2000
  });

}


// imprimer avec l'imprimante
function  onPrintSelected(){
   showInvoiceDialog.value = false;
   
   printInvoice(lastInvoice);
}
// imprimer le PDF
function onPdfSelected(){
  showInvoiceDialog.value = false;
  downloadInvoice(lastInvoice);
}

// mettre la facture en attente
function savePendingInvoice(){
  if(!clientName.value && invoiceItems.value.length ===0){
    toast.add({ severity: 'warn', summary: 'Facture vide', detail: 'Impossible de mettre une facture vide en attente.', life: 3000 });
    return;
  }

  const pending = {
    id: Date.now(),
    clientName:clientName.value ||'ClientDivers',

    items:JSON.parse(JSON.stringify(invoiceItems.value)),

    totalAmount:totalAmount.value,
    amountPaid: amountPaid.value || 0,
    change: change.value || 0,
    tva_pro: tva_pro.value || 0,
    clientPhone: clientPhone.value ||'N/A',
    clientInfo: clientInfo.value || 'N/A',
    date: new Date()
  };

  pendingInvoices.value.push(pending);
    clientName.value = '';
    invoiceItems.value = [];
    totalAmount.value = 0;
    amountPaid.value = 0;
    change.value = 0;
    tva_pro.value = 0;
    clientInfo.value = '';
    clientPhone.value ='';
   toast.add({ severity: 'success', summary: 'Facture en attente', detail: 'La facture a été mise en attente.', life: 3000 });
}

// reprendre la facture en attente
function resumeInvoice(pending){
  if(pendingInvoices.value.length ===0){
    toast.add({ severity: 'warn', summary: 'Facture vide', detail: 'Pas de factures en attente.', life: 3000 });
    return;
  }
    clientName.value = pending.clientName;
    invoiceItems.value = JSON.parse(JSON.stringify(pending.items));
    totalAmount.value = pending.totalAmount;
    amountPaid.value = pending.amountPaid;
    change.value = pending.change;
    tva_pro.value = pending.tva_pro;
    clientInfo.value = pending.clientInfo;
    clientPhone.value = pending.clientPhone;

    pendingInvoices.value = pendingInvoices.value.filter(inv => inv.id !==pending.id);

    showPendingDialog.value = false;
}

// supprimer la facture en attente
function removePendingInvoice(id) {
    pendingInvoices.value = pendingInvoices.value.filter(inv => inv.id !== id);
}

    
async function connectQZ() {
    if (!window.qz) {
        alert("QZ Tray n'est pas installé ou lancé !");
        return false;
    }
    if (!qz.websocket.isActive()) {
        try {
            await qz.websocket.connect();
        } catch (err) {
            alert("Impossible de se connecter à QZ Tray. Vérifiez qu'il est lancé et que le certificat est approuvé.");
            console.error(err);
            return false;
        }
    }
    return true;
}
function centerText(text, lineLength = 48) {
    const spaces = Math.floor((lineLength - text.length) / 2);
    return ' '.repeat(spaces > 0 ? spaces : 0) + text;
}

function formatLine(name, qty, price, total, currency, lineLength = 48) {
    // Affiche tout le nom du produit, aligne uniquement le reste
    const quantity = qty.toString().padStart(4);
    const priceStr = price.toFixed(2).padStart(9);
    const totalStr = total.toFixed(2).padStart(9);

    // Retourne la ligne complète
    return `${name} ${quantity} ${priceStr} ${currency} ${totalStr} ${currency}\n`;
}


// Centrer et mettre en gras / double taille
function printHeader(name) {
    return [
        { type: 'raw', format: 'plain', data: '\x1B\x40' },           // Reset
        { type: 'raw', format: 'plain', data: '\x1B\x61\x01' },       // Centre le texte
        { type: 'raw', format: 'plain', data: '\x1B\x21\x30' },       // Double hauteur + double largeur
        name + '\n',
        { type: 'raw', format: 'plain', data: '\x1B\x21\x00' },       // Retour à normal
        { type: 'raw', format: 'plain', data: '\x1B\x61\x00' }        // Alignement à gauche
    ];
}


async function printInvoice(invoice) {
    try {
        const printerName = localStorage.getItem('printerName');
        if (!printerName) {
            alert("Veuillez d'abord configurer une imprimante !");
            return;
        }
        const copies = Number(localStorage.getItem('printerCopies')) || 1;
        const cashier_username =localStorage.getItem('username')
        const config = qz.configs.create(printerName);
        const profile = userProfile.value || {};
        const currency = profile.currency_preference || 'N/A';
        const lineLength = 48; // Largeur standard 80mm

        const data = [
            { type: 'raw', format: 'plain', data: '\x1B\x40' }, // Reset imprimante

            // Nom de l'entreprise centré
              ...printHeader(profile.entrep_name || 'Magasin'),

            // Autres informations alignées à gauche
            (profile.adress || '') + '\n',
            'Tel     :' + (profile.phone_number || '') + '\n',
            'RCCM    :' + (profile.rccm_number || '') + '\n',
            'ID.NAT : ' + (profile.id_nat || '') + '\n',
            'N.IMPOT : ' + (profile.impot_number || '') + '\n',
            
            '-'.repeat(lineLength) + '\n',

            `Caissier(e) : ${cashier_username}\n`,
            `Client : ${invoice.client_name}\n`,
            `Points : ${invoice.customer_points || ''}\n`,
            '-'.repeat(lineLength) + '\n',
            'Produit       Qt     P.U        S.total\n',
            '-'.repeat(lineLength) + '\n'
        ];

        // Produits
        invoice.items.forEach(item => {
            const product = products.value.find(p => p.id === item.product);
            const name = product ? product.name : 'Produit inconnu';
            const qty = Number(item.quantity);
            const price = Number(item.price);
            const total = qty * price;

            data.push(formatLine(name, qty,    price,    total,  currency, lineLength));
        });

        const tvaInvoice = calculateInvoiceTva(invoice.items);
        console.log('TVA invoice:', tvaInvoice);

        // Totaux
        const totalInvoice = Number(invoice.total_amount ?? invoice.items.reduce((sum, item) => sum + (item.total ?? item.quantity * item.price), 0));
        
        data.push(`Réduction     : ${Number(invoice.points_discount || 0).toFixed(2)} ${currency}\n`);
        data.push(`Montant percu : ${Number(invoice.amount_paid || 0).toFixed(2)} ${currency}\n`);
        data.push(`TVA           : ${Number(tvaInvoice || 0).toFixed(2)} ${currency}\n`);
        data.push(`Reste         : ${Number(invoice.change || 0).toFixed(2)} ${currency}\n`);
        data.push('-'.repeat(lineLength) + '\n');
        // Informations fiscales DGI
        if (invoice.dgi_confirmed === true) {

            data.push('-'.repeat(lineLength) + '\n');

            data.push(centerText('FACTURE NORMALISEE DGI', lineLength) + '\n');
            data.push(centerText('CONFIRMEE', lineLength) + '\n');

            data.push(`NIM : ${invoice.dgi_nim || ''}\n`);

            data.push(
                `DEF/DGI : ${invoice.dgi_code_def || ''}\n`
            );

            data.push(
                `Compteurs : ${invoice.dgi_counters || ''}\n`
            );

            data.push('-'.repeat(lineLength) + '\n');

            if (invoice.dgi_qr_code) {
                data.push('\x1B\x61\x01'); // Centrer

                data.push(
                    generateEscPosQRCode(invoice.dgi_qr_code)
                );

                data.push('\n');
                data.push('\x1B\x61\x00'); // Alignement gauche

                data.push(
                    centerText('Scannez le QR Code DGI', lineLength) + '\n'
                );
            }
        }
        // Message final centré
        data.push(centerText(`${invoice.invoice_number}`, lineLength) + '\n\n');
        data.push(centerText('Merci de votre confiance !', lineLength) + '\n\n');
        data.push(centerText('Powered By Bilatech.org', lineLength) + '\n\n');
        data.push('\x1D\x56\x41\x10'); // Coupe automatique

        for (let i = 0; i < copies; i ++){
            const printData = [
                ...data,
                '\x1D\x56\x41\x10' // Coupe papier pour CHAQUE copie
            ];
          await qz.print(config, printData);
        }
       

        alert("Facture imprimée avec succès !");
    } catch (err) {
        console.error(err);
        alert("Erreur impression : " + err.message);
    }
} 


import jsPDF from "jspdf";

const isGeneratingInvoice = ref(false)

async function downloadInvoice(selectedInvoice) {
   isGeneratingInvoice.value = true
  try{

      const pdfBlob = await clientInvoiceAPI({
      invoice_id:selectedInvoice.id
    })
    const blob = new Blob( [pdfBlob], { type: 'application/pdf' } );
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a');
    link.href = url;
    link.download = 'factures.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }catch(error){
    
  }finally{
    isGeneratingInvoice.value = false;
  }
 
}

async function generatePdfInvoice(invoice) {

    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    doc.setFontSize(18);
    doc.text("FACTURE", 105, 20, { align: "center" });

    doc.setFontSize(12);
    doc.text(`Client : ${invoice.client_name}`, 20, 40);
    doc.text(`Caissier : ${localStorage.getItem('username')}`, 20, 48);



    doc.line(20, 85, 190, 85);

    doc.text("Produits :", 20, 95);

    let y = 105;

    invoice.items.forEach(item => {
        const product = products.value.find(p => p.id === item.product) || {};

        doc.text(`${product.name || 'Produit'}`, 20, y);
        doc.text(`Qté : ${item.quantity}`, 100, y);
        doc.text(`PU : ${item.price}`, 140, y);
        doc.text(`Total : ${(item.quantity * item.price).toFixed(2)}`, 170, y);

        y += 8;
    });

    doc.text(`Total         : ${invoice.total_amount.toFixed(2)}`, 20, 60);
    doc.text(`Montant perçu : ${invoice.amount_paid.toFixed(2)}`, 20, 68);
    doc.text(`TVA          : ${tva_pro.value.toFixed(2)}`, 20, 76);
    doc.text(`Reste         : ${invoice.change.toFixed(2)}`, 20, 84);

    doc.save(`facture_${Date.now()}.pdf`);
}


      
</script>

<template>

  <div class="pos-shell">
 
<!-- Remplace uniquement ta <section> produits. Aucun nouvel import, la logique est inchangée. -->
<!-- ══════════════════ SECTION PRODUITS ══════════════════ -->
<section class="pos-panel products-panel">

  <header class="panel-header">
    <div class="panel-title">
      <i class="pi pi-box"></i>
      <span>Produits</span>
    </div>
    <Button
      icon="pi pi-refresh"
      text
      rounded
      size="small"
      severity="secondary"
      v-tooltip.bottom="'Actualiser'"
      @click="forceRefreshProducts"
    />
  </header>

  <!-- Recherche -->
  <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
    <div class="relative">
      <i class="pi pi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-color"></i>
      <InputText
        v-model="filters.global.value"
        placeholder="Rechercher un produit..."
        class="pl-9"
        fluid
      />
    </div>

    <div class="relative">
      <i class="pi pi-barcode pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-color"></i>
      <InputText
        ref="barcodeInput"
        v-model="barcodeSearch"
        placeholder="Code-barres..."
        class="pl-9"
        fluid
      />
    </div>
  </div>
   <!-- Remplace uniquement le bloc "Produits en cartes" (le <div class="products-wrapper"> complet) -->
<div class="products-wrapper mt-3 min-w-0 w-full">
  <DataView
    :value="filteredProducts"
    layout="grid"
    :rows="12"
    :paginator="true"
    dataKey="id"
    class="products-view"
    :pt="{ content: { style: 'background: transparent; padding: 0;' } }"
  >
    <template #grid="slotProps">
      <!--
        4 colonnes EXACTEMENT égales, lignes de hauteur identique.
        Le CSS est en style inline : aucune autre règle (PrimeFlex, CSS maison,
        purge Tailwind) ne peut l'annuler.
      -->
      <div
        style="
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          grid-auto-rows: 17rem;
          gap: 0.75rem;
          width: 100%;
        "
      >
        <article
          v-for="data in slotProps.items"
          :key="data.id"
          class="group flex h-full min-w-0 flex-col overflow-hidden rounded-xl
                 border border-surface-200 bg-surface-0
                 transition duration-200 hover:border-primary/50 hover:shadow-md
                 dark:border-surface-700 dark:bg-surface-900"
        >
          <!-- Image : hauteur fixe -->
        <div
          class="relative h-28 w-full shrink-0 overflow-hidden
                bg-surface-100 dark:bg-surface-800
                flex items-center justify-center p-2"
        >
          <img
            v-if="data.image"
            :src="data.image"
            :alt="data.name"
            loading="lazy"
            decoding="async"
            class="w-full h-full object-contain
                  transition duration-300
                  group-hover:scale-105"
          />

          <div
            v-else
            class="flex size-full items-center justify-center text-muted-color"
          >
            <i class="pi pi-image text-2xl opacity-60"></i>
          </div>
        </div>

          <!-- Informations -->
          <div class="flex min-w-0 flex-1 flex-col p-2.5">

            <!-- Nom : 2 lignes max, coupé avec « … » au-delà -->
            <h3
              class="m-0 h-10 min-w-0 shrink-0 overflow-hidden text-sm
                     font-semibold leading-5 text-surface-900 line-clamp-2
                     [overflow-wrap:anywhere] dark:text-surface-0"
              :title="data.name"
            >
              {{ data.name }}
            </h3>

            <!-- Prix -->
            <p class="mt-4 mb-0 shrink-0 truncate text-base font-bold text-primary">
              {{ formatPrice(data.price) }}
              <small class="text-xs font-medium text-muted-color">
                {{ userProfile?.currency_preference || '' }}
              </small>
            </p>

            <!-- Actions toujours en bas -->
            <div class="mt-auto flex shrink-0 items-center gap-1.5">
              <Button
                label="Ajouter"
                icon="pi pi-cart-plus"
                size="small"
                class="min-w-0 flex-1 !px-2"
                @click="addToInvoice(data)"
              />
              <Button
                icon="pi pi-gift"
                size="small"
                severity="secondary"
                outlined
                v-tooltip.top="'Offrir'"
                aria-label="Offrir"
                @click="addGiftToInvoice(data)"
              />
            </div>
          </div>
        </article>
      </div>
    </template>

    <template #empty>
      <div class="flex flex-col items-center gap-2 py-10 text-center text-muted-color">
        <i class="pi pi-search text-3xl opacity-60"></i>
        <span class="text-sm">Aucun produit trouvé.</span>
      </div>
    </template>
  </DataView>
</div>
</section>
 
    <!-- ══════════════════ SECTION FACTURE ══════════════════ -->
    <section class="pos-panel invoice-panel">
 
      <header class="panel-header">
        <div class="panel-title">
          <i class="pi pi-receipt"></i>
          <span>Nouvelle facture</span>
        </div>
        <div class="pending-wrapper">
          <Button
            label="En attente"
            icon="pi pi-clock"
            class="pending-btn"
            @click="showPendingDialog = true"
          />
          <Badge
            v-if="pendingCount > 0"
            :value="pendingCount"
            severity="danger"
            class="pending-badge"
          />
        </div>
      </header>
 
      <!-- Client -->
      <div class="client-section">
        <div class="field-group">
          <label class="field-label">Téléphone</label>
          <div class="input-icon">
            <i class="pi pi-phone"></i>
            <InputText
              v-model="clientPhone"
              placeholder="Numéro de téléphone..."
              class="field-input"
              @blur="searchCustomerByPhone"
            />
          </div>
        </div>
 
        <!-- Nouveau client -->
        <div v-if="isNewCustomer" class="new-customer-box">
          <div class="new-customer-badge">
            <i class="pi pi-user-plus"></i> Nouveau client
          </div>
          <div class="new-customer-fields">
            <InputText v-model="clientName" placeholder="Nom" class="field-input" />
            <InputText v-model="clientLastName" placeholder="Post-nom" class="field-input" />
            <Dropdown
              v-model="clientSexe"
              :options="customerSexe"
              placeholder="Sexe"
              optionLabel="label"
              optionValue="value"
              class="field-input"
            />
          </div>
          <button class="btn-save-customer" @click="saveNewCustomer">
            <i class="pi pi-check-circle"></i> Enregistrer
          </button>
        </div>
 
        <div class="field-group">
          <label class="field-label">Client</label>
          <div class="client-inputs">
            <InputText v-model="clientName" placeholder="Nom du client..." class="field-input" />
            <InputText
              v-if="customer"
              v-model="clientInfo"
              readonly
              class="field-input field-readonly"
            />
          </div>
        </div>
      </div>
 
      <!-- Articles de la facture -->
      <div class="invoice-items">
        <div v-if="!invoiceItems.length" class="items-empty">
          <i class="pi pi-shopping-cart"></i>
          <span> Ajoutez un produit depuis la liste.</span>
        </div>
 
        <div v-for="(data, idx) in invoiceItems" :key="data.product?.id ?? idx" class="item-row">
          <div class="item-main">
            <span class="item-name">{{ data.product?.name ?? data.name }}</span>
            <span class="item-unit">{{ formatPrice(data.price) }} × {{ data.quantity }}</span>
          </div>
 
          <div class="qty-control">
            <button
              class="qty-btn"
              @click="data.quantity > 1 ? updateQuantity(data, data.quantity - 1) : null"
            >−</button>
            <InputNumber
              v-model.number="data.quantity"
              class="qty-input"
              @input="updateQuantity(data, data.quantity)"
              @blur="handleBlurQuantity(data)"
            />
            <button
              class="qty-btn qty-btn-plus"
              @click="updateQuantity(data, data.quantity + 1)"
            >+</button>
          </div>
 
          <span class="item-total">{{ formatPrice(data.quantity * data.price) }}</span>
 
          <button class="btn-remove" v-tooltip.left="'Retirer'" @click="removeFromInvoice(data.product?.id)">
            <i class="pi pi-times"></i>
          </button>
        </div>
      </div>
 
      <!-- Totaux -->
      <div class="totals-section">
        <div class="totals-grid">
          <div class="total-row">
            <span class="total-label">Sous-total</span>
            <span class="total-value">{{ formatPrice(totalAmount) }} {{ userProfile?.currency_preference }}</span>
            <span class="total-exchange">({{ exchangeRate(totalAmount) }})</span>
          </div>
          <div class="total-row tva-row">
            <span class="total-label">TVA</span>
            <span class="total-value danger">{{ formatPrice(tva_pro) }} {{ userProfile?.currency_preference }}</span>
            <span class="total-exchange">({{ exchangeRate(tva_pro) }})</span>
          </div>
          <div v-if="pointsDiscount > 0" class="total-row discount-row">
            <span class="total-label">Réduction pts</span>
            <span class="total-value success">− {{ formatPrice(pointsDiscount) }} {{ userProfile?.currency_preference }}</span>
            <span class="total-exchange">({{ exchangeRate(pointsDiscount) }})</span>
          </div>
          <div class="total-divider"></div>
          <div v-if="pointsDiscount > 0" class="total-row final-row">
            <span class="total-label">Total final</span>
            <span class="total-value primary bold">{{ formatPrice(finalTotal) }} {{ userProfile?.currency_preference }}</span>
            <span class="total-exchange">({{ exchangeRate(finalTotal) }})</span>
          </div>
          <div class="total-row reste-row">
            <span class="total-label">Reste</span>
            <span class="total-value danger bold">{{ formatPrice(change) }} {{ userProfile?.currency_preference }}</span>
            <span class="total-exchange">({{ exchangeRate(change) }})</span>
          </div>
        </div>

      <!-- Mode de paiement -->
      <div class="mt-2 flex flex-col gap-1">
        <label class="field-label">Mode de paiement</label>

        <div class="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Mode de paiement">
          <button
            v-for="m in paymentMethods"
            :key="m.value"
            type="button"
            role="radio"
            :aria-checked="paymentMethod === m.value"
            class="relative flex flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-1.5 text-[11px] font-medium leading-tight transition
                  focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            :class="paymentMethod === m.value
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-surface-200 bg-surface-0 text-surface-600 hover:border-surface-400 hover:bg-surface-50 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-300 dark:hover:border-surface-500 dark:hover:bg-surface-800'"
            @click="selectPaymentMethod(m.value)"
          >
            <i :class="[m.icon, 'text-base']"></i>
            <span class="w-full truncate text-center">{{ m.label }}</span>

            <i
              v-if="paymentMethod === m.value"
              class="pi pi-check-circle absolute right-1 top-1 text-[10px]"
            ></i>
          </button>
        </div>
      </div>


        <div class="payment-row">
          <label class="field-label">Montant payé</label>
          <InputNumber
            v-model="amountPaid"
            mode="decimal"
            :maxFractionDigits="2"
            locale="en-US"
            :useGrouping="false"
            class="payment-input"
            inputClass="text-right"
            @input="onInput"
          />
        </div>

                      <!-- Référence Mobile Money -->
        <div v-if="paymentMethod === 'MOBILE_MONEY'" class="payment-row">
            <label class="field-label">
                Référence de paiement Mobile Money
            </label>

            <InputText
                v-model="paymentReference"
                placeholder="Ex. MPESA123456789"
                class="payment-input"
            />
        </div>

      </div>


      <!-- Actions -->
      <div class="invoice-actions">
        <button class="action-btn cancel" @click="confirmCancelInvoice">
          <i class="pi pi-times"></i> Annuler
        </button>
        <button class="action-btn hold" @click="savePendingInvoice">
          <i class="pi pi-shopping-bag"></i> En attente
        </button>
        <button v-if="customer" class="action-btn points" @click="showPointsDialog = true">
          <i class="pi pi-star"></i> Points
        </button>
        <button class="action-btn pay" @click="createInvoice">
          <i class="pi pi-money-bill"></i> Payer &amp; imprimer
        </button>
      </div>
    </section>
 

<Dialog
  header="Factures en attente"
  v-model:visible="showPendingDialog"
  modal
  :closable="true"
  class="w-full max-w-lg p-0"
>
  <!-- Contenu -->
  <div class="bg-white rounded-b-lg shadow-md p-4">
    
    <!-- Message si pas de facture -->
    <div v-if="pendingInvoices.length === 0" class="text-center py-8 text-gray-500">
      <i class="pi pi-minus-circle text-4xl mb-2 block text-indigo-400"></i>
      <h2 class="text-lg font-semibold">Pas de factures en attente</h2>
    </div>

    <!-- Tableau des factures -->
    <div v-else>
      <DataTable
        :value="pendingInvoices"
        dataKey="id"
        responsiveLayout="scroll"
        class="text-sm"
        stripedRows
        tableStyle="min-width: 100%;"
      >
        <!-- Client -->
        <Column
          field="clientName"
          header="Client"
          class="font-semibold text-gray-700"
        />
        <!-- Total -->
        <Column
          field="totalAmount"
          header="Total"
          class="text-right font-semibold text-indigo-600"
        >
          <template #body="{ data }">
            {{ formatPrice(data.totalAmount) }} {{ userProfile?.currency_preference || '' }}
          </template>
        </Column>
        <!-- Actions -->
        <Column header="Actions" class="text-center">
          <template #body="{ data }">
            <div class="flex justify-center gap-2">
              <Button
                label=""
                icon="pi pi-replay"
                size="small"
                class="bg-indigo-500 hover:bg-indigo-600 text-white rounded-md text-xs px-3 py-1 shadow-sm"
                @click="resumeInvoice(data)"
              />
              <Button
                label=""
                icon="pi pi-trash"
                size="small"
                severity="danger"
                class="text-xs px-3 py-1 rounded-md shadow-sm"
                @click="removePendingInvoice(data.id)"
              />
            </div>
          </template>
        </Column>
      </DataTable>
    </div>
    
  </div>
</Dialog>



<!-- Remplace uniquement ton <Dialog>. Aucun nouvel import, la logique est inchangée. -->
<Dialog
    v-model:visible="showInvoiceDialog"
    :header="fiscalConfigActive && !fiscalConfirmed
        ? 'Normalisation fiscale DGI'
        : 'Choisir une action'"
    modal
    :closable="false"
    :style="{ width: '26rem' }"
    :breakpoints="{ '480px': '94vw' }"
>
    <div class="flex flex-col gap-6">

        <!-- Configuration fiscale active -->
        <template v-if="fiscalConfigActive && !fiscalConfirmed">
            <div class="flex flex-col items-center gap-3 text-center">
                <span class="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <i class="pi pi-shield text-3xl"></i>
                </span>

                <div>
                    <h3 class="m-0 text-lg font-semibold text-surface-900 dark:text-surface-0">
                        Normaliser cette facture ?
                    </h3>
                    <p class="m-0 mt-2 text-sm leading-relaxed text-muted-color">
                        Une configuration fiscale active a été détectée. Transmettre cette facture
                        à la DGI permet d'obtenir son QR Code et ses références fiscales.
                    </p>
                </div>
            </div>

            <div class="flex flex-col gap-2">
                <Button
                    label="Normaliser avec la DGI"
                    icon="pi pi-shield"
                    fluid
                    :loading="fiscalNormalizing"
                    :disabled="fiscalNormalizing"
                    @click="onNormalizeSelected"
                />
                <Button
                    label="Imprimer sans normalisation"
                    icon="pi pi-print"
                    severity="secondary"
                    outlined
                    fluid
                    :disabled="fiscalNormalizing"
                    @click="onPrintSelected"
                />
                <Button
                    label="Télécharger en PDF"
                    icon="pi pi-file-pdf"
                    severity="secondary"
                    outlined
                    fluid
                    :disabled="fiscalNormalizing"
                    @click="onPdfSelected"
                />
            </div>
        </template>

        <!-- Après confirmation DGI ou sans configuration active -->
        <template v-else>
            <div v-if="fiscalConfirmed" class="flex flex-col items-center gap-3 text-center">
                <span class="flex size-16 items-center justify-center rounded-full bg-green-500/10 text-green-600 dark:text-green-400">
                    <i class="pi pi-check-circle text-3xl"></i>
                </span>

                <div>
                    <h3 class="m-0 text-lg font-semibold text-surface-900 dark:text-surface-0">
                        Facture confirmée par la DGI
                    </h3>
                    <p class="m-0 mt-2 text-sm leading-relaxed text-muted-color">
                        Le QR Code et les références fiscales seront ajoutés à votre impression.
                    </p>
                </div>
            </div>

            <div class="flex flex-col gap-2">
                <Button
                    label="Imprimer la facture"
                    icon="pi pi-print"
                    fluid
                    @click="onPrintSelected"
                />
                <Button
                    label="Télécharger en PDF"
                    icon="pi pi-file-pdf"
                    severity="secondary"
                    outlined
                    fluid
                    @click="onPdfSelected"
                />
            </div>
        </template>

        <!-- Fermer -->
        <div class="border-t border-surface-200 pt-3 dark:border-surface-700">
            <Button
                label="Fermer"
                icon="pi pi-times"
                severity="secondary"
                text
                fluid
                :disabled="fiscalNormalizing"
                @click="showInvoiceDialog = false"
            />
        </div>

    </div>
</Dialog>



<Dialog v-model:visible="showCancelConfirm" header="Annuler la facture" modal class="w-80">
  <p class="text-center text-gray-700 mb-4">Voulez-vous vraiment annuler cette facture ?</p>

  <div class="flex justify-center gap-3">
    <Button label="Non" class="p-button-text" @click="showCancelConfirm=false" />
    <Button label="Oui" severity="danger" @click="cancelInvoiceConfirmed" />
  </div>
</Dialog>


<!--  Modal réduction par points -->
<Dialog
  v-model:visible="showPointsDialog"
  header="Utiliser les points fidélité"
  :modal="true"
  :style="{ width: '400px' }"
>

  <div v-if="selectedCustomer" class="space-y-3">

    <!-- Infos client -->
    <div class="bg-indigo-50 p-3 rounded-lg text-sm">
      <div class="font-semibold text-indigo-700">
        Points disponibles : {{ selectedCustomer.balance_point }}
      </div>

      <div class="text-gray-600 text-xs">
        Valeur :
        {{ formatPrice(selectedCustomer.total_value_points) }}
        {{ userProfile?.currency_preference || '' }}
      </div>
    </div>

    <!-- Saisie points -->
    <div>
      <label class="text-sm text-gray-600">Montant de la réduction</label>

      <InputNumber
        v-model="discountValueInput"
        :max="selectedCustomer.total_value_points"
        :min="0"
        mode="decimal"
        :useGrouping="false"
        class="w-full mt-1"
      />
    </div>
  <!-- Numéro carte fidélité -->
    <div>
      <label class="text-sm text-gray-600">Numéro de la carte</label>

      <InputText
        v-model="enteredCardNumber"
        placeholder="Entrez le numéro de la carte"
        class="w-full mt-1"
      />
    </div>
    <!-- Boutons -->
    <div class="flex justify-end gap-2 mt-4">

      <Button
        label="Annuler"
        icon="pi pi-times"
        severity="secondary"
        @click="showPointsDialog = false"
      />

      <Button
        label="Appliquer"
        icon="pi pi-check"
        class="bg-indigo-600 text-white"
        @click="applyPointsDiscount"
      />

    </div>

  </div>

 </Dialog>




<!-- Remplace ton bloc <Transition> ET supprime tout le CSS .invoice-loading-* / .spinner-ring / .loading-* -->
<!-- Seul ajout éventuel dans le <script setup> si ProgressBar n'est pas enregistré globalement :
     import ProgressBar from 'primevue/progressbar' -->

<!-- OVERLAY DE CHARGEMENT FACTURE -->
<Transition
  enter-active-class="transition-opacity duration-200 ease-out"
  enter-from-class="opacity-0"
  leave-active-class="transition-opacity duration-200 ease-in"
  leave-to-class="opacity-0"
>
  <div
    v-if="isGeneratingInvoice"
    class="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-900/70 p-5 backdrop-blur-sm"
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <div
      class="w-full max-w-sm rounded-2xl border border-surface-200 bg-surface-0 px-7 py-9 text-center shadow-2xl dark:border-surface-700 dark:bg-surface-900"
    >
      <!-- Icône + anneau animé -->
      <div class="relative mx-auto mb-6 flex size-20 items-center justify-center">
        <span class="absolute inset-0 rounded-full bg-primary/10"></span>
        <span
          class="absolute inset-0 animate-spin rounded-full border-4 border-surface-200 border-t-primary dark:border-surface-700"
        ></span>
        <i class="pi pi-file-pdf relative text-3xl text-primary"></i>
      </div>

      <h3 class="m-0 text-lg font-bold text-surface-900 dark:text-surface-0">
        Génération de la facture
      </h3>

      <p class="m-0 mt-2 text-sm leading-relaxed text-muted-color">
        Veuillez patienter pendant la préparation de votre document PDF.
      </p>

      <ProgressBar mode="indeterminate" class="mt-6" style="height: 6px" />

      <p class="m-0 mt-3 text-xs font-medium text-primary">
        Traitement en cours…
      </p>
    </div>
  </div>
</Transition>





  </div>

</template>



<style scoped>
.pos-shell {
  --ink: #15302a;
  --ink-soft: #2c4a42;
  --bg: #eef1ef;
  --surface: #ffffff;
  --line: #dce3df;
  --muted: #667a73;
  --amber: #c98a1d;
  --amber-bg: #fbf1dc;
  --danger: #b93a2a;
  --success: #1d7a4b;
  --radius: 12px;
 
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 16px;
  padding: 16px;
  background: var(--bg);
  min-height: 100vh;
  box-sizing: border-box;
  color: var(--ink);
}
 
.pos-panel {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}
 
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  background: var(--ink);
  color: #fff;
}
.panel-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.05rem;
  font-weight: 600;
}
.refresh-btn { color: #fff !important; }
 
/* ───────── Recherche ───────── */
.search-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding: 14px 18px 6px;
}
.search-field { position: relative; }
.search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--muted);
  z-index: 1;
}
.search-input { width: 100%; padding-left: 36px !important; border-radius: 10px !important; }
 
/* ───────── Produits (cartes 2 par ligne) ───────── */
.products-wrapper { padding: 8px 12px 12px; flex: 1; overflow-y: auto; }
.products-view :deep(.p-dataview-content) { background: transparent; border: 0; padding: 0; }
/* Le conteneur des cartes passe à la ligne : 3 cartes par ligne, de gauche à droite */
.products-view :deep(.p-dataview-content) {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
}
/* PrimeVue 3 : conteneur interne ajouté autour des cartes */
.products-view :deep(.p-dataview-content > div:not(.product-cell)) {
  flex: 0 0 100%;
  width: 100%;
  display: flex;
  flex-wrap: wrap;
}
.products-view :deep(.p-paginator) { background: transparent; border: 0; }
 
.product-cell {
  flex: 0 0 33.3333%;
  max-width: 33.3333%;
  width: 33.3333%;
  padding: 6px;
  box-sizing: border-box;
}
.product-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  border-left: 4px solid var(--ink);
}
.product-name {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  line-height: 1.3;
  min-height: 2.6em;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.product-price {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--ink);
}
.product-price small { font-size: 0.75rem; font-weight: 500; color: var(--muted); margin-left: 2px; }
 
.product-actions { display: flex; gap: 8px; margin-top: auto; }
.btn-add {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 10px;
  border: 0;
  border-radius: 8px;
  background: var(--ink);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
.btn-add:hover { background: var(--ink-soft); }
.btn-gift {
  width: 40px;
  border: 1px solid var(--amber);
  border-radius: 8px;
  background: var(--amber-bg);
  color: var(--amber);
  cursor: pointer;
}
.btn-gift:hover { background: var(--amber); color: #fff; }
 
/* ───────── Client ───────── */
.client-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--line);
}
.field-group { display: flex; flex-direction: column; gap: 4px; }
.field-label { font-size: 0.8rem; font-weight: 600; color: var(--muted); }
.field-input { width: 100%; border-radius: 10px !important; }
.field-readonly { background: var(--bg) !important; color: var(--muted); }
.client-inputs { display: flex; gap: 8px; }
.client-inputs > * { flex: 1; min-width: 0; }
.input-icon { position: relative; }
.input-icon > i {
  position: absolute; left: 12px; top: 50%; transform: translateY(-50%);
  color: var(--muted); z-index: 1;
}
.input-icon :deep(input) { padding-left: 36px; }
 
.new-customer-box {
  padding: 12px;
  background: var(--amber-bg);
  border: 1px dashed var(--amber);
  border-radius: var(--radius);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.new-customer-badge { font-weight: 600; color: var(--amber); display: flex; gap: 8px; align-items: center; }
.new-customer-fields { display: grid; grid-template-columns: 1fr 1fr 110px; gap: 8px; }
.btn-save-customer {
  align-self: flex-end;
  display: flex; align-items: center; gap: 6px;
  padding: 8px 14px;
  border: 0; border-radius: 8px;
  background: var(--success); color: #fff; font-weight: 600; cursor: pointer;
}
 
/* ───────── Articles ───────── */
.invoice-items {
  flex: 1;
  min-height: 160px;
  max-height: 300px;
  overflow-y: auto;
  padding: 10px 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.items-empty {
  margin: auto;
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  color: var(--muted); font-size: 0.9rem; text-align: center;
}
.items-empty i { font-size: 1.6rem; }
 
.item-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto 28px;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
}
.item-main { display: flex; flex-direction: column; min-width: 0; }
.item-name { font-weight: 600; font-size: 0.9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item-unit { font-size: 0.78rem; color: var(--muted); }
.item-total { font-weight: 700; min-width: 64px; text-align: right; }
 
.qty-control {
  display: flex;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: hidden;
}
.qty-btn {
  width: 28px; height: 30px;
  border: 0; background: var(--bg); color: var(--ink);
  font-size: 1rem; cursor: pointer;
}
.qty-btn-plus { background: var(--ink); color: #fff; }
.qty-input { width: 44px; }
.qty-input :deep(input) { width: 44px; text-align: center; border: 0; border-radius: 0; padding: 4px; box-shadow: none; }
 
.btn-remove {
  width: 28px; height: 28px;
  border: 0; border-radius: 50%;
  background: transparent; color: var(--danger); cursor: pointer;
}
.btn-remove:hover { background: #f8e3df; }
 
/* ───────── Totaux ───────── */
.totals-section {
  padding: 14px 18px;
  background: var(--bg);
  border-top: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.totals-grid { display: flex; flex-direction: column; gap: 6px; }
.total-row { display: grid; grid-template-columns: 1fr auto auto; gap: 10px; align-items: baseline; }
.total-label { color: var(--muted); font-size: 0.9rem; }
.total-value { font-weight: 600; }
.total-exchange { font-size: 0.78rem; color: var(--muted); min-width: 70px; text-align: right; }
.total-value.danger { color: var(--danger); }
.total-value.success { color: var(--success); }
.total-value.primary { color: var(--ink); }
.total-value.bold { font-weight: 800; }
.total-divider { height: 1px; background: var(--line); margin: 4px 0; }
.final-row .total-value { font-size: 1.1rem; }
.reste-row { padding: 8px 10px; background: var(--surface); border-radius: 8px; border: 1px solid var(--line); }
.reste-row .total-value { font-size: 1.15rem; }
 
.payment-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.payment-input { flex: 1; max-width: 220px; }
.payment-input :deep(input) { width: 100%; font-weight: 700; font-size: 1.1rem; border-radius: 10px; }
 
/* ───────── Actions ───────── */
.invoice-actions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: 8px;
  padding: 14px 18px 18px;
}
.action-btn {
  display: flex; align-items: center; justify-content: center; gap: 6px;
  padding: 11px 10px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink);
  font-weight: 600;
  cursor: pointer;
}
.action-btn.cancel { color: var(--danger); border-color: #ecc3bc; }
.action-btn.hold { color: var(--ink); }
.action-btn.points { color: var(--amber); border-color: var(--amber); background: var(--amber-bg); }
.action-btn.pay {
  grid-column: 1 / -1;
  padding: 14px;
  font-size: 1.05rem;
  background: var(--success);
  border-color: var(--success);
  color: #fff;
}
.action-btn.pay:hover { filter: brightness(0.94); }
 
/* ───────── En attente ───────── */
.pending-wrapper { position: relative; }
.pending-btn {
  background: transparent !important;
  border: 1px solid rgba(255, 255, 255, 0.45) !important;
  color: #fff !important;
}
.pending-badge { position: absolute; top: -8px; right: -8px; }
 
/* ───────── Responsive ───────── */
@media (max-width: 960px) {
  .pos-shell { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
  .product-cell { flex-basis: 50%; max-width: 50%; width: 50%; }
}
@media (max-width: 520px) {
  .search-row { grid-template-columns: 1fr; }
  .new-customer-fields { grid-template-columns: 1fr; }
  .item-row { grid-template-columns: minmax(0, 1fr) auto 28px; }
  .item-total { grid-column: 1 / 3; text-align: left; }
}


/* transition */


.invoice-loading-overlay {
    position: fixed;
    inset: 0;
    z-index: 99999;
    background: rgba(15, 23, 42, 0.72);
    backdrop-filter: blur(5px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
}

.invoice-loading-card {
    width: 100%;
    max-width: 380px;
    padding: 35px 28px;
    background: #fff;
    border-radius: 18px;
    text-align: center;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
}

.invoice-spinner {
    width: 75px;
    height: 75px;
    position: relative;
    margin: 0 auto 22px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.spinner-ring {
    position: absolute;
    inset: 0;
    border: 4px solid #e2e8f0;
    border-top-color: #2563eb;
    border-right-color: #2563eb;
    border-radius: 50%;
    animation: invoice-spin 0.9s linear infinite;
}

.invoice-spinner .pi-file-pdf {
    font-size: 27px;
    color: #2563eb;
}

.invoice-loading-card h3 {
    margin: 0 0 10px;
    font-size: 19px;
    font-weight: 700;
    color: #1e293b;
}

.invoice-loading-card p {
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
    color: #64748b;
}

.loading-progress {
    height: 5px;
    width: 100%;
    background: #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
    margin: 25px 0 16px;
}

.loading-progress-bar {
    height: 100%;
    width: 35%;
    background: #2563eb;
    border-radius: 10px;
    animation: invoice-progress 1.5s ease-in-out infinite;
}

.loading-note {
    color: #2563eb;
    font-size: 12px;
    font-weight: 600;
}

.loading-note i {
    margin-right: 5px;
}

@keyframes invoice-spin {
    to {
        transform: rotate(360deg);
    }
}

@keyframes invoice-progress {
    0% {
        transform: translateX(-110%);
    }
    100% {
        transform: translateX(300%);
    }
}

.loading-fade-enter-active,
.loading-fade-leave-active {
    transition: opacity 0.25s ease;
}

.loading-fade-enter-from,
.loading-fade-leave-to {
    opacity: 0;
}

</style>