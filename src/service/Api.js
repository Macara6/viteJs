
import axios from "axios";
import { API_BASE } from "./api_base";



export async function login(usernam, password, rememberMe) {
    const LOGIN_URL = `${API_BASE}login/`;
    try {
        const response = await axios.post(LOGIN_URL, {
            username: usernam,
            password: password,
            remember_me: rememberMe
        });
        const { id, username, email, token, refresh , is_superuser, status} = response.data;
        
        localStorage.setItem('token',token);
        localStorage.setItem('refresh_token',refresh);
       // console.log('token ', token)
        localStorage.setItem('id',id);
        localStorage.setItem('username',usernam);
        localStorage.setItem('email',email);
        
        localStorage.setItem('is_superuser', is_superuser);
        localStorage.setItem('status', status)
        return { id, username, email, token ,is_superuser, status};

    } catch (error) {
        console.error('Error logging in:', error);
        throw error;
    }
}

// fonction pour la déconnexion 
export async function logoutAPI(){
    const LOGOUT_URL = `${API_BASE}logout/`;
    const refresh = localStorage.getItem('token')
    try{
        await axios.post(LOGOUT_URL, {
            refresh: refresh,
        },{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        })
        localStorage.clear();

    }catch(error){
        console.error('error to logout', error)
    }
}


// fonction pour actualiser le token
export async function refreshToken(){
    const REFRESH_TOKEN_URL = `${API_BASE}refresh-token/`;
    const refreshToken = localStorage.getItem('refresh_token');

    if(!refreshToken){
        console.log('No refresh token found. Please log in again.');
        throw new Error('No refresh token found. Please log in again.');

    }
    try {
        const response = await axios.post(REFRESH_TOKEN_URL, {
            refresh:refreshToken,
        });
        const { token } = response.data;
        localStorage.setItem('token',token);
        console.log('Token refreshed:', token);
        return token;

    } catch (error){
        console.error('Error refreshing token', error.response ? error.response.data : error);
        throw error;

    }

}

// fonction pour verifier le code secrete
export async function verifySecretKey(key){
    const VERIFY_KEY_URL =`${API_BASE}secret_key/verify/`;
    try{
        const response = await axios.post(VERIFY_KEY_URL, 
          {key},
          {
            headers:{
                'Authorization' : `Bearer ${localStorage.getItem('token')}`
            }
          }
        );
        return response.data;
    } catch (error) {
        console.error('Error verifying secret key:', error.response?.data || error);
        throw error;
    }
}

export async function deleteSecretKey(data){
    const DELETE_KEY_URL = `${API_BASE}secret_key/`;
    try{
        const response = await axios.delete(DELETE_KEY_URL, {
            data, 
            headers:{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error("error lors de la suppression du code", error);
    }
}
// fonction pourverifier le status du code secret 
export async function checkSecretKeyStatus() {
    const STATUS_URL = `${API_BASE}secret_key/status/`;

    try {
        const response = await axios.get(STATUS_URL, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data; // { has_key: true } ou { has_key: false }
    } catch (error) {
        console.error('Error checking secret key status:', error.response?.data || error);
        throw error;
    }
}

// fonction pour vrifier le status de l'abonnement
export async function checkSubsrictionStatus(){
    const  SUB_STATUS_URL = `${API_BASE}subscription/status/`;
    try{
        const response = await axios.get(SUB_STATUS_URL, {
            headers :{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error("error lors de la verification du status de l'abonnement", error)
    }
}

export async function createOrUpdateSecretKey(secretData){
    const SECRET_KEY_URL = `${API_BASE}secret_key/`; 
    try{
        const response = await axios.post(SECRET_KEY_URL, secretData, {
            headers :{
                 'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
          console.error('Error checking secret key status:', error.response?.data || error);
        throw error;
    }
}

//fonction pour changer le mot de passe 
export async function changePassword(oldPassword, newPassword){
    const CHANGE_PASSWORD_URL = `${API_BASE}change-password/`;
    try{
        const response = await axios.put(CHANGE_PASSWORD_URL,{old_password: oldPassword,  new_password: newPassword,}, {
            headers:{
                'Authorization' :`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error("Erreur lors du changement de mot de passe :", error);
        throw error.response?.data || { detail: "Erreur inconnue" };
    }
}

// function demander le code pour réinitialisation
export async function requestPasswordReset(email){
    const URL_REQUEST = `${API_BASE}password-reset-request/`;
    try{
        const response = await axios.post(URL_REQUEST, {email});
        return response.data;
    }catch(error){
        console.error('error lors de la demande de la reinitialisation', error.response?.data || error);
        throw error;
    }
}
// ffonction confirme le mot de passe avec le token
export async function confirmPasswordReset(token, newPassword){
    const URL_CONFIRM = `${API_BASE}password-reset-confirm/`;
    try{
        const response = await axios.post(URL_CONFIRM,{
            token:token,
            new_password:newPassword
        });
        return response.data;
    }catch(error){
        console.log('error lors de la confirmation du mot de passe ', error.response?.data || error);
        throw error;
    }
}



// fonction pour afficher les categorys
export async function fetchCategorys(){
    const CATEGORY_URL = `${API_BASE}category/`;

    try{
        const response =  await axios.get(CATEGORY_URL);
        return await response.data.results;
    }catch(error){
        console.error('errer fetching produits:',error);
        throw error; 
    }
}


export async function getCategoryByUser(userID) {
    const LIMIT = 200;  // charge plus vite
    let nextUrl = `${API_BASE}category/by-user/${userID}/?limit=${LIMIT}`;
    let allCategories = [];

    try {
        while (nextUrl) {
            const response = await axios.get(nextUrl, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });
            const data = response.data;
            // Ajoute les résultats obtenus
            allCategories.push(...data.results);

            // Passage à la page suivante
            nextUrl = data.next;
        }

        return allCategories; // liste complète
    } catch (error) {
        console.error("Erreur fetching categories :", error);
        throw error;
    }
}



export async function createCategorie(categoryData) {
    const CATEGORY_URL_CREATE = `${API_BASE}category/create/`;
    try{
        const response = await axios.post(CATEGORY_URL_CREATE,categoryData,{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error('erreur lors de la creation du categorie',error);
        throw error;
    }
    
}

export async function deleteCategorie(categoryId) {
    const DELETE_CATEGORY_URL = `${API_BASE}category/delete/${categoryId}/`;
    try {
        const response = await axios.delete(DELETE_CATEGORY_URL, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    } catch (error) {
        console.error('Erreur lors de la suppression de la catégorie', error);
        throw error;
    }
}


// fonction pour creer un nouveau produit 
export async function  createProductAPI(productData){

    const CREATE_PRODUCT_URL= `${API_BASE}productCreate/`;
    try{
        const response = await axios.post(CREATE_PRODUCT_URL,productData,{
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
      });
  
      return response.data;

    }catch(error){
       ( console.error('Error creating product', error.response ? error.response.data : error))
    }
}

// function pour creer le produit du depôt 
export async function  createDepotProduit(productData) {
    const CREATE_DEPOT_PRODUCT = `${API_BASE}depotProduit/`;
    try{
        const response = await axios.post(CREATE_DEPOT_PRODUCT, productData,{
            headers:{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error('error de la creeation du produit depot')
    }  
}

// api pour les produits 
export async function fetchProduits(userId) {
    const LIMIT = 200;  // mettre 200 → 5× plus rapide
    let offset = 0;

    let allProducts = [];
    let nextUrl = `${API_BASE}products/?user_created=${userId}&limit=${LIMIT}&offset=${offset}`;

    while (nextUrl) {
        const response = await axios.get(nextUrl, {
            headers: {
                Authorization: `Bearer ${localStorage.getItem('token')}`,
            }
        });

        const data = response.data;
        allProducts.push(...data.results);

        nextUrl = data.next;  // API renvoie directement l’URL page suivante
    }

    return allProducts;
}


export async function updateProductAPI(productId, productData){
    const UPDATE_PRODUCT_URL = `${API_BASE}products/${productId}/`;
    try {
        const response = await axios.put(UPDATE_PRODUCT_URL, productData,{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        
        return response.data;
    } catch (error){
        console.log('Error updating product', error.response ? error.response.data : error);
        throw error;
    }
}
// function pour ajouter le stock du produit
export async function addStockAPI(produitId, quantity, motif){
    const ADD_STOCK_URL = `${API_BASE}products/addStock/${produitId}/`;
    try{
        const response = await axios.post(ADD_STOCK_URL, {quantity,motif} ,{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error("error lors de l'ajout du stock",error.response ? error.response.data :error);
    }
}

export async function subtrackStock(productId, quantity, motif){
    const SUBTRACK_URL = `${API_BASE}products/subtractStock/${productId}/`;
    try{
        const response = await axios.post(SUBTRACK_URL, {quantity, motif}, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error("error lors de la soutrie de produit dans le stock", error.response? error.response.data :error);
    }
}

// fetche history stock
export async function fetchStockHistory(userId){
    const STOCK_HISTORY_VIEW = `${API_BASE}stockHistoryViews/?added_by=${userId}`;
    try{
        const response = await axios.get(STOCK_HISTORY_VIEW, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data.results;
    }catch(error){
        console.log("erreur lors de la recuperation de l'hisroeique",error)
    }
}

export async function deleteStockHistory(histoId){
    const DELETE_HISTO_STOCK = `${API_BASE}stockHistory/delete/${histoId}/`;
    try{
        const response = await axios.delete(DELETE_HISTO_STOCK, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.log('erreur lors de la suppression', error);
    }
}


// afficher toutes les factures du parent et ses enfant 
const PAGE_SIZE = 200;      // le backend peut le plafonner à 50 : on s'adapte à ce qui est reçu
const CONCURRENCY = 6;  


export async function fetchInvoicesAllUsers({ onFirstPage, onProgress, signal } = {}) {
    const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
    const get = (url) => axios.get(url, { headers, signal }).then((r) => r.data);

    try {
        // 1) Première page : donne `count`, `next` et la vraie taille de page
        const first = await get(`${API_BASE}invoicesView/?limit=${PAGE_SIZE}`);
        const total = first.count ?? first.results.length;
        const pages = [first.results];
        let loaded = first.results.length;

        onFirstPage?.(first.results, total);
        onProgress?.(loaded, total);

        if (!first.next) return dedupe(pages.flat());

        // 2) On construit l'URL de toutes les autres pages à partir de `next`
        const urls = buildPageUrls(first.next, first.results.length, total);

        if (urls) {
            // 3) Téléchargement parallèle limité (pool de workers)
            const results = new Array(urls.length);
            let cursor = 0;

            const worker = async () => {
                while (cursor < urls.length) {
                    const i = cursor++;
                    const data = await get(urls[i]);
                    results[i] = data.results;
                    loaded += data.results.length;
                    onProgress?.(loaded, total);
                }
            };

            await Promise.all(
                Array.from({ length: Math.min(CONCURRENCY, urls.length) }, worker)
            );
            pages.push(...results);
        } else {
            // Pagination par curseur : pas d'accès direct, on suit `next` en séquence
            let next = first.next;
            while (next) {
                const data = await get(next);
                pages.push(data.results);
                loaded += data.results.length;
                onProgress?.(loaded, total);
                next = data.next;
            }
        }

        return dedupe(pages.flat());
    } catch (error) {
        if (axios.isCancel(error)) throw error;
        console.error('Error fetching invoices', error);
        throw error;
    }
}
// afficher les utilisateur pour les notification 
// Génère les URLs des pages 2..N (offset ou page). Retourne null si impossible (curseur).
function buildPageUrls(nextUrl, pageSize, total) {
    const totalPages = Math.ceil(total / pageSize);
    const base = new URL(nextUrl, window.location.href);
    const urls = [];

    if (base.searchParams.has('offset')) {
        for (let p = 1; p < totalPages; p++) {
            const u = new URL(base);
            u.searchParams.set('offset', String(p * pageSize));
            urls.push(u.toString());
        }
        return urls;
    }

    if (base.searchParams.has('page')) {
        for (let p = 2; p <= totalPages; p++) {
            const u = new URL(base);
            u.searchParams.set('page', String(p));
            urls.push(u.toString());
        }
        return urls;
    }

    return null;
}

// Si une facture est créée pendant le chargement, les pages se décalent : on évite les doublons
function dedupe(items) {
    const map = new Map();
    for (const inv of items) map.set(inv.id ?? JSON.stringify(inv), inv);
    return [...map.values()];
}

// pour generer le rapport du stock en  pdf

export async function generateReportInvoicesPDFAPI(report_data) {
    const URL_REPORT_PDF = `${API_BASE}invoicesReport/`;

    try {
        const response = await axios.get(URL_REPORT_PDF, {
            params: report_data,
            headers: {
                Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
            responseType: "blob",
        });

        return response.data;
    } catch (error) {
        const data = error.response?.data;

        if (data instanceof Blob) {
            console.error(
                "Réponse d'erreur Django :",
                await data.text()
            );
        } else {
            console.error("Erreur API :", data || error.message);
        }

        throw error;
    }
}

// pour generer la facture client

export async function clientInvoiceAPI(invoiceId) {
    const URL_PDF_CLIENT_INVOICE = `${API_BASE}invoice/client_pdf/`;

    try{
        const response = await axios.get(URL_PDF_CLIENT_INVOICE, {
            params: invoiceId,
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            },
            responseType:"blob"
        })
        return response.data;
    }catch(error){
        const data = error.response?.data;
        
        if (data instanceof Blob) {
            console.error(
                "Réponse d'erreur Django :",
                await data.text()
            );
        } else {
            console.error("Erreur API :", data || error.message);
        }
        throw error;
    }
    
}

// fetch users online
export async function fetchConnectionHistory(){
    const LIMIT = 200;
    let nextUrl = `${API_BASE}online/history/?limit=${LIMIT}`;
    let allHistorys = [];
    
    try {
        while (nextUrl){
            const response = await axios.get(nextUrl, {
                headers:{
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });
            const data = response.data;
            allHistorys.push(...data.results);
            nextUrl = data.next;
        }
    }catch(error){
        console.error('error fetching history :',error)
    }
   return allHistorys;
}

// fuction to fetch comments
export async function fetchCommentsAPI(){
    const LIMIT = 200;
    let nextUrl = `${API_BASE}send-comment/?limit=${LIMIT}`;
    let allComments = []
    
    try{
        while(nextUrl){
            const response = await axios.get(nextUrl, {
                headers:{
                    'Authorization' :`Bearer ${localStorage.getItem('token')}`
                }
            });
            const data = response.data;
            allComments.push(...data.results);
            nextUrl = data.next
        }
    }catch(error){
        console.error('error to fetching comments :', error)
    }
    return allComments;
}

// fonction pour afficher les notification  avec les vues
export async function fetchNoticationsAPI(userId) {
    try {
        const response = await axios.get(
            `${API_BASE}notifications-user/?user_id=${userId}`,
            {
                headers: {
                    'Authorization':
                        `Bearer ${localStorage.getItem('token')}`
                }
            }
        );
        return response.data;

    } catch (error) {

        console.error('error fetching notifications:', error);

        return [];
    }
}

export async function fetchNotificationForUserAPI(userId){
    const NOTIFICATION_USER_URL = `${API_BASE}notifications-user/?user_id=${userId}`;
    try{
        const response = await axios.get(NOTIFICATION_USER_URL, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data
    }catch(error){
        console.errer('error lors de la requiperation des notifications', error);
    }
}

export async function markAsReadAPI(notificationData){

    const URL_MARKASREAD = `${API_BASE}notification-mark-view/`;

    try {
        const response = await axios.post(URL_MARKASREAD, notificationData,{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error('error to mark :',error)
    }
}




// function pour afficher les commentaires
export async function fetchCommentDetail(commentId){
    const URL_COMMENT_DETAIL =`${API_BASE}comment/${commentId}/`;
    try{
        const response = await axios.get(URL_COMMENT_DETAIL,{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error('error to fetching comment detail :', error)
    }
}

// supprimer un commentaires
export async function deleteCommentAPI(commentID){
    const URL_DELETE_COM = `${API_BASE}comment/${commentID}/`;
    try{
        const response = await axios.delete(URL_DELETE_COM,{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error('error to delete comment');
    }
}

export async function sendCommentAPI(commentData) {
    const SEND_COMMENT_URL = `${API_BASE}send-comment/`;
    try{
        const response = await axios.post(SEND_COMMENT_URL, commentData,{
            headers:{
                'Content-Type': 'application/json',
            }
        });
        return response.data;
    }catch(error){
        console.error('error to send comments :', error)
    }
    
}
// reponse par email
export async function replyGmailAPI(replyData) {
    const URL_REPLY_GMAIL = `${API_BASE}email-reply/`;
    try{
        const response = await axios.post(URL_REPLY_GMAIL,replyData,{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`,
                'Content-Type':'application/json'
            }
        });
        return response.data;
    }catch(error){
        console.error('error to reply gmail')
    }
}

export async function replyNoficationAPI(data){
    const URL_NOTIF_REPLY = `${API_BASE}notification-reply/`;
    try{
        const response = await axios.post(URL_NOTIF_REPLY, data, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`,
                'Content-Type':'application/json'
            }
        });
        return response.data;
    }catch(error){
        console.error('error reply notification');
        throw error;
    }
}

export async function sendNotification(data){
    const URL_SEND_NOTIFICATION = `${API_BASE}send_notification/`;
    try{
        const response = await axios.post(URL_SEND_NOTIFICATION,data,{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`,
                'Content-Type':'application/json'
            }
        });
        return response.data
    }catch(errer){
        console.error('error to send notification ', errer);
    }
}


// afficher les utilisateur qui sont de la corbeille 
export async function fetchInvoicesAllChildrent(onlyChildren = true) {
    let INVOICE_URL = `${API_BASE}invoicesView/`;
    if (onlyChildren) {
        INVOICE_URL += '?only_children=true';
    }

    try {
        const response = await axios.get(INVOICE_URL, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data.results;
    } catch (error) {
        console.error('Error fetching invoices', error);
        throw error;
    }

}
export async function deleteInvoiceAPI(invoiceId){
    const DELETE_INVOICE = `${API_BASE}invoices/delete/${invoiceId}/`;
    try{
        const response = await axios.delete(DELETE_INVOICE ,{
            headers:{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.log('error to deleteting invoice')
        throw error;
    }
}

export async function cancelInvoiceAPI(invoiceId){
    const CANCEL_INVOICE = `${API_BASE}invoice/cancel/${invoiceId}/`;
    try{
        const response = await axios.post(CANCEL_INVOICE,{}, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data
    }catch(error){
        console.error('Error canceling invoice:', error.response ? error.response.data : error);
        throw error;
    }
}

export async function fetchChartTotals(baseUserId, date){
    const url_chart = `${API_BASE}invoice-chart/`;
    try{
        const {data} = await axios.get(url_chart, {
         params: { base_user_id: baseUserId, date },
         headers:{
           'Authorization': `Bearer ${localStorage.getItem('token')}`
         }
        });
        return data.totals_by_cashier;
    }catch(error){
         console.error("Erreur lors de la recuperation du totals:", error)
    }
}

// fonction pour la statistique 

export async function  fetchStatistic(userId = null) {
    const url_statistic = `${API_BASE}statistic/`;
    const params = {};

    if(userId){
         params.user_id = userId;
    }

    try{
        const response = await axios.get(url_statistic ,{
            params:params,
            headers :{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        
        return response.data

    }catch(error){
        console.error('Error lors de la recuperation statistique :', error.response ? error.response.data : error);
        throw error
    }

}

// fonction pour affichier le tableau  de bord & tout PDF

export async function fetchDashboardAPI(dashboardData){
    const URL_DASHBOARD =`${API_BASE}bashbord/`;

    try{
        const response = await axios.get(URL_DASHBOARD, {
            params:dashboardData,
            headers:{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data
    }catch(error){
        console.error('Error lors de la recuperation du bashboard :', error.response ? error.response.data : error);
        throw error;
    }
}


export async function generateReportAPI(report_data) {

    const URL_GENERATE_PDF = `${API_BASE}gerateRapport/`;

    try {

        const response = await axios.get(URL_GENERATE_PDF, {
            params: report_data,

            headers: {
                Authorization: `Bearer ${localStorage.getItem('token')}`
            },

            responseType: 'blob'
        });

        return response.data;

    } catch (error) {

        console.error(
            "Erreur lors de la génération du rapport :",
            error.response ? error.response.data : error
        );

        throw error;
    }
}

// pour generer le rapport du stock 
export async function generateReportStockAPI(stock_data){
    const URL_STOCK_PDF = `${API_BASE}generateRapportStock/`;

    try{
        const response = await axios.get(URL_STOCK_PDF, {
            params:stock_data,
            headers : {
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            },
            responseType:'blob'
        });
        return response.data
    }catch(error){
        console.error(
            "Erreur lors de la génération du rapport :",
            error.response ? error.response.data : error
        );
        throw error;
    }
}

// function pour stock vue 

export async function stockViewAPI(stock_data) {
    const URL_STOCK_VIEW = `${API_BASE}stockView/`;

    try{
        const response = await axios.get(URL_STOCK_VIEW, {
            params:stock_data,
            headers: {
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            },
        });
        return response.data

    }catch(error){
        console.error(
            "Erreur lors de la recuperation view stock :",
            error.response ? error.response.data : error
        );
        throw error
    }
}



export async function deleteProductAPI(productId){
    const DELETE_PRODUCT_URL = `${API_BASE}products/${productId}/`;
    try{
        const response =  await axios.delete(DELETE_PRODUCT_URL, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        return response.data;
    }catch (error) {
        console.error('Error deleting product', error.response ? error.response.data : error);
        throw error;
    }
}

// APi pours les utlisateur 
export async function fetchUsers(){
    const USER_URL = `${API_BASE}usersView/`;
    try{
        const response = await axios.get(USER_URL);
       
        return await response.data.results;
    }catch (error){
        console.error('error fetching invoices',error);
        throw error;
    }
}
export async function fetchUsersOnlineAPI(){
    const URL_ONLINE_USERS = `${API_BASE}online/users/`;
    try{
        const response = await axios.get(URL_ONLINE_USERS, {
           headers:{
            'Authorization':`Bearer ${localStorage.getItem('token')}`
           }
        });
        return response.data;
    }catch(error){
       console.error('error to fetch online users :', error)
    }
}

export async function fetchUserForId(userId){
    const URL_USERFORID = `${API_BASE}users/views/`;
    try{
        const response = await axios.get(URL_USERFORID,{
            params:{user_id:userId},
            headers :{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data.results;
    }catch(error){
        console.error('error to fetching invoices', error);
        throw error;
    }
}
//
export async function getUsersCreatedByMe() {
    const URL_BYMY = `${API_BASE}users/created-by-me/`;
    try{
        const response = await axios.get(URL_BYMY, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data.results;
    }catch(error){
        throw error.response?.data || { detail: "Erreur inattendue lors du chargement des utilisateurs." };
    }
}


export async function getUsersCreatedBy(userId) {
  const URL_USER = `${API_BASE}users-created-by/`;
  try {
    const response = await axios.get(URL_USER, {
      params: { user_id: userId },
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    })
    return response.data;
  } catch (error) {
    console.error("Erreur lors de la récupération des utilisateurs créés :", error)
    return []
  }
}

export async function fetchUserIdsForChart(baseUserId){
    const url = `${API_BASE}user-for-chart/`;
    try{
        const {data} = await axios.get(url, {
        params: { base_user_id: baseUserId },
         headers:{
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        });
        return data.user_ids;
    }catch(error){
        console.error("Erreur lors de la récupération des utilisateurs créés :", error)
        return []
    }
}

// afficher les utilisateur qui sont de la corbeille 
export async function fetchTrashedUser(){
    const LIMIT =200;
    let nextUrl = `${API_BASE}users/trashed/?limit=${LIMIT}`;
    let allUsers = [];

    try{
        while (nextUrl){
         const response = await axios.get(nextUrl, {
            headers :{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
         });
         const data = response.data;
         allUsers.push(...data.results);
         nextUrl = data.next;
        }
        return allUsers;
    }catch(error){
        console.log('error lors de la recuperations des utilisateur dans le corbeille', error);
    }
}
// fonction pour afficher les utilisateur notication 

export async function fetchUsersForNotification() {
    const LIMIT = 200;
    let nextUrl = `${API_BASE}users-notification/?limit=${LIMIT}`;
    let allUsers = [];

    try{
        while(nextUrl){
            const response = await axios.get(nextUrl, {
                headers :{
                    'Authorization':`Bearer ${localStorage.getItem('token')}`
                }
            });
            const data = response.data;
            allUsers.push(...data.results);
            nextUrl = data.next;
        }
        return allUsers;
            
    }catch(error){
        console.error('error lors la recuperation des utilisateur', error)
    }
}

// function pour restaure l'utilisateur 
export async function restoreUser(userId) {
    const url_restore = `${API_BASE}users/restore/${userId}/`;

    try {
        const response = await axios.post(url_restore, {}, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        return {
            error: false,
            status: response.status,
            data: response.data,
            message: response.data.message
        };

    } catch (error) {
        console.error("Erreur lors de la restauration de l'utilisateur", error.response);

        return {
            error: true,
            status: error.response?.status || 500,
            data: error.response?.data || null
        };
    }
}
// fnction pour bloqué l'utilisateur 
export async function blokedUserApi(userId) {
    const BLOCKED_USER_URL = `${API_BASE}user/blocked/${userId}/`;
    try{
        const response = await axios.post(BLOCKED_USER_URL,{},{
            headers: {
                 'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });

        return {
            error:false,
            status: response.status,
            data : response.data,
            message:response.data.message
        }

    }catch(error){
        console.error('error to blocked user :', error);
    }
    
}
// 
export async function unblockedUserApi(userId) {
    const UNBLOCKED_USR_URL = `${API_BASE}user/unblocked/${userId}/`;
    try{
        const response = await axios.post(UNBLOCKED_USR_URL, {},{
            headers:{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        })
        return response.data;
    }catch(error){
        console.error('error to unblocked user :', error);
    }
    
}

// suprression dans la corbeille
export async function deleteUserForCorb(userId){
    const url_delete = `${API_BASE}users/delete-permanent/${userId}/`;
    try{
        const response = await axios.delete(url_delete,{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error("error lors de la suppression de l'utilisateur", error);
    }
}

// fonction detail user
export async function fetchUserById(userId){
    const USER_URL = `${API_BASE}usersView/${userId}/`;
    try{
        const response = await axios.get(USER_URL,{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch (error){
        console.error('error fecthing user:', error)
        throw error
    }
}

// fuonction pour ceer un utilisateur 
export async function createUserAPI(userData){
    const CREATE_USER_URL = `${API_BASE}userCreate/`;
    try{
        const response = await axios.post(CREATE_USER_URL,userData,{
            headers:{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        return response.data;

    }catch(error){

        if(error.response){
            return {
                error: true,
                status: error.response.status,
                data: error.response.data
              };
        } else{
            return {
                error: true,
                message: 'Une erreur s’est produite lors de la création de l’utilisateur.'
              };
        }
       
    }
}


// function pour nouveau compte 
export async function registerAPI(userData){
    const REGISTER_URL = `${API_BASE}register/`;
    try{
        const response = await axios.post(REGISTER_URL, userData);
        return response.data
    } catch(error){
        if (error.response){
            return {
                error: true,
                status:error.response.status,
                data:error.response.data
            };
        }else{
            return {
                error: true,
                message: "Erreur réseau. veuillez réessayer."
            };
        }
    }
}


export async function updateUser(userId,userData){
    const UPDATE_URL = `${API_BASE}userUpdateView/${userId}/`;
    try{
        const response = await axios.put(UPDATE_URL,userData, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`,
            }
        });
      
        return response;

    } catch(error){
        console.log('Error updating user', error.response?.data || error);
    }
}
// foncton pour supprimer l'utilisateur 
export async function deleteUserAPI(userId){
    const DELETE_USER_URL = `${API_BASE}user/delete/${userId}/`;
    try{
        const response = await axios.delete(DELETE_USER_URL, {
            headers:{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error('Error deleting product', error.response ? error.response.data : error);
        throw error;
    }
}

//fonction pour créer un client 
export async function createCustomer(customerData){
    const CREATE_CUSTOMER = `${API_BASE}customer/created/`;
    try{
        const response = await axios.post(CREATE_CUSTOMER, customerData,{
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    }catch(error){
        console.error('error to createting a new customer', error.respons ? error.response.data : error);
        throw error;
    }
}

// fonction pour afficher les clients
export async function fetchCustomer(){
    const LIMIT = 200;
    let nextUrl = `${API_BASE}customer/listView/?limit=${LIMIT}`;
    let allCustomers = [];
    try{
        while (nextUrl){
            const response = await axios.get(nextUrl, {
                headers:{
                    'Authorization':`Bearer ${localStorage.getItem('token')}`
                }
            });
            const data = response.data;
            allCustomers.push(...data.results);
            nextUrl = data.next;
        }
        return allCustomers;
    }catch(error){
        console.error('error to fetching customer',error);
    }
}
// function pour supprimer le client 
export async function deleteCustomerAPI(customerId){
    const DELETE_CUSTOMER = `${API_BASE}customer/delete/${customerId}/`;
    try{
        const response = await axios.delete(DELETE_CUSTOMER, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        })
        return response.data;
    }catch(error){
        console.error('error :', error);
    }
}


// fonction pour creer une facture 
export async function createInvoiceAPI(invoiceData) {
    const CREATE_INVOICE_URL = `${API_BASE}invoices/`;
    try{
        const response = await axios.post(CREATE_INVOICE_URL, invoiceData, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`,
                'Content-Type' : 'application/json'
            }
        });
        return response.data;
    } catch(error){
        console.error('Error creating invoice:', error.response ? error.response.data : error);
        throw error;
    }
}

// fonction pour géneré la carte de fidelité
export const downloadCard = async (customerId) => {
    const URL_DOWNLOADCARD = `${API_BASE}customer/${customerId}/loyalty-card/`;
    const response = await axios.get(URL_DOWNLOADCARD, {
        responseType: 'blob' 
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));

    const link = document.createElement("a");
    link.href = url;
    link.download = "carte_fidelite.pdf";
    link.click();

    window.URL.revokeObjectURL(url);
}


export async function fetchInvoiceDetail(invoiceId){
    const URL_DeTAIL_INVOICE = `${API_BASE}invoice/detail/?invoice=${invoiceId}`;
    try{
        const response = await axios.get(URL_DeTAIL_INVOICE, {
            headers:{
                 'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data.results;
    } catch(error){
        console.error['Error to fetching invoice detail', error]
        throw error;
    }
}

// function pour afficher le profil de l'utilisateur
const profileCache = new Map(); // cache en mémoire

export async function fetchUserProfilById(userId) {
  //  Retourne depuis le cache si existe
  if (profileCache.has(userId)) {
    return profileCache.get(userId);
  }

  try {
    const { data } = await axios.get(
      `${API_BASE}userProfil/?user=${userId}`,
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      }
    );

    const results = Array.isArray(data.results) ? data.results : [];

    profileCache.set(userId, results);

    return results;
  } catch (error) {
    console.error('Error fetching user profile:', error?.response?.data || error);
    throw error;
  }
}

export const togglePoint = (id) =>{
    return axios.post(`${API_BASE}userProfil/toggle/${id}/`);
}




export async function updateUserAPI(userData){
    const UPDATE_USER_API = `${API_BASE}user/update/`;
    try{
        const response = await axios.patch(UPDATE_USER_API, userData, {
            headers:{
                'Authorization': `Bearer ${localStorage.getItem('token')}`,
                'Content-Type': 'application/json',
            }
        });
        return response.data;
    }catch(error){
        console.log('Error to updating user', error.response?.data || error);
        throw error;
    }
}


export async function updateUserProfile(prodileData){
    const UPATE_PROFILE = `${API_BASE}userProfil/update/`;
    try{
        const response = await axios.put(UPATE_PROFILE, prodileData, {
            headers :{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    } catch(error){
        console.log('error to update user profile');
        throw error;
    }
}

export async function createUserProfl(profileCreateData){
    const CREATE_USER_PROFILE = `${API_BASE}userProfil/create/`;
    try{
        const response = await axios.post(CREATE_USER_PROFILE, profileCreateData,{
            headers :{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
      
        return response.data;
    } catch(error){
        console.error('error de creeation du profile:', error);
        throw error;
    }
}
// fonction pour gerer afficher les abonnements 
export async function fetchSubscription(){
    const SUBSRIPTION_URL =`${API_BASE}listSubsription/`;
    try{
        const response = await axios.get(SUBSRIPTION_URL);
        return  response.data.results;
    }catch(error){
        console.error('errer tetching subscriptions');
        throw error;
    }
}

// function pour affiche l'abonnement selon l'utilisateur 
export async function fetchSubscriptionByUser(subscriptionUser){
    const URL_SUBSCRIOTION = `${API_BASE}subscription/user/${subscriptionUser}/`;
    try{
        const response = await axios.get(URL_SUBSCRIOTION, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    } catch(error){
        console.error('erreur to feching subscription');
        throw error; 
    }
}

// fonction pour creer l'abonnment
export async function createdSubscription(subscriptionData){
    const CREATE_SUBSCRIPTION_URL =  `${API_BASE}createSubscription/`;
     try {
        const response = await axios.post(CREATE_SUBSCRIPTION_URL, subscriptionData, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        console.log('Subscription created:', response.data);
        return response.data
     } catch (error) {
        console.error('Error creating Subcription :', error.response ? error.response.data : error);
        throw error;
     }
    
}
// fonction pour modifer l'abonnement
export async function updateSubscription(userId, subscriptionData){
    const UPDATE_SUBSRIPTION_URL = `${API_BASE}subscription/update/${userId}/`;
    try{
        const response = await axios.put(UPDATE_SUBSRIPTION_URL, subscriptionData , {
            headers : {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
    } catch (error) {
        console.log('Error update subscription :', error.response ? error.response.data : error);
        throw error;
    }
}

// fonvtion  pour afficher l'abonnement pour l'utilisateur 
export async function fecthSubscriptionByUserId(userId){
    const URL = `${API_BASE}subscription/${userId}/`;

     try{
        const response = await axios.get(URL, {
            headers :{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data;
     }catch(error){
        console.log('Error fetching subscription by user', error.response?.data ||error);
        throw error;
     }
}
// fonction pour reactivé l'abonnement 
export async function reactivateSubscription(userId, status){
   const REACTIVATE_URL = `${API_BASE}subscription/reactivate/${userId}/`;
   try{
       const response = await axios.post(REACTIVATE_URL,
        {
            status:status
       },
       {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
       });
       
       return response.data;

   }catch(error){
      console.log('Error reativating subscription: ',error.response?.data || error );
      throw error;
   }
}
// fonction pour afficher l'historique de payement abonnement

export async function fetchSubscriHistoryInovoice(page = 1, limit = 50) {
    const offset = (page - 1) * limit;
    const HISTORY_INVOICES_SUB = 
       `${API_BASE}subscriptionHistory/?limit=${limit}&offset=${offset}`;
    
       try{
          const response = await axios.get(HISTORY_INVOICES_SUB, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`,
            }
          });
          return {
            results: response.data.results,
            count: response.data.count || 0,
            next: response.data.next,
            previous: response.data.previous,
            total_paid_amount: response.data.total_paid_amount,
            total_unpaid_amount:response.data.total_unpaid_amount
          }

       }catch(error){
         console.error('Error fetching invoices subscription ', error);
         throw error;
       }

    
}
export async function confirmPayementSubcriptionAPI(invoice_id){
    const CONFIRMURL = `${API_BASE}subscriptionHistory/`;
     try{
        const response = await axios.patch(CONFIRMURL, 
            {
              invoice_id:invoice_id
            },
            {
                headers:{
                    'Authorization':`Bearer ${localStorage.getItem('token')}`
                }

            });
            return response.data;
     }catch(error){
        console.error('error lors de la confirmation :', error);
     }
}

export async function deleteInvoiceSubscriptionAPI(invoice_id){
    const DELETE_INVOICE_SUB = `${API_BASE}subscriptionHistory/`;
    try{
        const response = await axios.delete(DELETE_INVOICE_SUB,
            
            {
               data :{
                 invoice_id:invoice_id
               },

                headers:{
                    'Authorization':`Bearer ${localStorage.getItem('token')}`
                }
            }
        );
            return response.data
    }catch(error){
        console.error('error to delete invoice :', error)
    }
    
}





export async function deleteSubscriptionAPI(userId) {
    const URL_DELETE_SUB = `${API_BASE}subscription/reactivate/${userId}/`;
    try{
        const response = await axios.delete(URL_DELETE_SUB, {
            headers :{
                 'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        })
        return response.data;
    }catch(error){
        console.error('error to delete subscription :', error);
    }
    
}

export const fetchSubscriptionByEmail = async (email) => {
    const URL_PAY =  `${API_BASE}subscription-by-email/`;
    const response = await axios.post(URL_PAY, {
        email:email
    })
    return response.data;
}

// functon to fetch to all cashout for all user
export async function fetchCashoutAllUsers() {
  const LIMIT = 200;
  let nextUrl = `${API_BASE}cashouts-all-users/?limit=${LIMIT}`;
  let allCashOuts = [];

  try {
    while (nextUrl) {
      const response = await axios.get(nextUrl, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      const data = response.data;
      allCashOuts.push(...data.results);
      nextUrl = data.next;
    }
  } catch (error) {
    console.error('Error fetching cashouts', error);
  }


  return allCashOuts;
}




export async function fetchCashOut(userId, page = 1, limit = 50) {
    const offset = (page - 1) * limit;

    const CASHOUT_URL =
        `${API_BASE}cashouts/?user=${userId}&limit=${limit}&offset=${offset}`;

    try {
        const response = await axios.get(CASHOUT_URL, {
            headers: {
                Authorization: `Bearer ${localStorage.getItem('token')}`,
            }
        });

        console.log('Cash Out List:', response.data);

        return {
            results: response.data.results || [],
            count: response.data.count || 0,
            next: response.data.next,
            previous: response.data.previous,

            total_usd: response.data.total_usd || 0,
           total_cdf: response.data.total_cdf || 0,
        };

    } catch (error) {
        console.error('Error fetching cashouts:', error);
        throw error;
    }
}







export async function fetchCashOutDetail(cashoutId){
    const URL = `${API_BASE}cashoutDetail/?cashout=${cashoutId}`;

    try{
        const response = await axios.get(URL, {
            headers: {
                'Authorization' : `Bearer ${localStorage.getItem('token')}`
            }
        });
        console.log('Cashout Detail', response.data);
        return response.data.results;

    }catch(error){
        console.error('Error fetching cashout detail', error.response?.data || error);
        throw error;
    }

}
export async function createCashOutAPI(cashoutData){
    const CREATE_URL = `${API_BASE}cashout/create/`;

    try{
        const response = await axios.post(CREATE_URL, cashoutData, {
            headers :{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        console.log('Cashout created', response.data);
    } catch(error){
        console.error('Error creating CashOut:', error.response?.data || error);
        throw error;
    }
}

export async function deleteCashout(cashoutId){
    const DELETE_URL = `${API_BASE}cashout/delete/${cashoutId}/`;

    try {
        const response = await axios.delete(DELETE_URL, {
            headers:{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        console.log('Cashout deletect',response.data);
        return response.data;
    } catch(error){
        console.error('Error deleting CashOut:', error.response?.data || error);
        throw error;
    }
}

// debut des fonctions sur le note d'entré
export async function createEntryNote(entryNoteData){
    const CREATE_ENTRY_NOTE = `${API_BASE}entryNote/create/`;

    try {
        const response = await axios.post(CREATE_ENTRY_NOTE, entryNoteData,{
            headers : {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        console.log('EntryNote create', response.data);
    }catch(error){
        console.error('Error creating EntryNote', error.response?.data || error);
        throw error;
    }
}
export async function fetchEntryNoteAllUser() {
    const LIMIT =200;
    let nextUrl = `${API_BASE}EntryNotes-all-users/?limit=${LIMIT}`;
    let allEntrys = [];
    try{
        while(nextUrl){
            const response = await axios.get(nextUrl, {
                headers : {
                   'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });
            const data = response.data;
            allEntrys.push(...data.results);
            nextUrl = data.next
        }
    }catch(error){
        console.error('Error fetching entry note', error);
    }
    return allEntrys;
}


export async function fechEntryNote(userId, page =1 , limit = 50){
    const offset = (page - 1 )* limit
    const FECHING_ENTRYNOTE = 
     `${API_BASE}entryNote/?user=${userId}&limit=${limit}&offset=${offset}`;

    try{
        const response = await axios.get(FECHING_ENTRYNOTE, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        console.log('EntryNote liste', response.data);
        
        return {
            results:response.data.results || [],
            count:response.data.count || 0,
            next: response.data.next,
            previous: response.data.previous,

            total_usd: response.data.total_usd || 0,
           total_cdf: response.data.total_cdf || 0,
        };

    }catch(error){
        console.error('error feching user', error)
        throw error;
    }
}

export async function fetchEntryNoteDetail(entryNoteId){
    const URL_DETAIL = `${API_BASE}entryNote/detail/?entrynote=${entryNoteId}`;

    try{
        const response = await axios.get(URL_DETAIL, {
            headers :{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        console.log('Entry note detail', response.data);
        return response.data.results;
    }catch(error){
        console.error('Error feching EntryNoteDetail',error.response?.data || error);
        
    }
}


export  async function deleteEntryNote(entryNoteId){
    const URL_DELETE_ENTRYNOTE = `${API_BASE}entryNote/delete/${entryNoteId}/`;

    try{
        const response = await axios.delete(URL_DELETE_ENTRYNOTE, {
            headers :{
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        console.log('EntryNote delete');
        return response.data;
    }catch(error){
       
    }
}
// fin du bloc pour les notes d'entrées

// function pour le payement MaishPay
export const paySubscription = async (data) => {
    const URL_PAY_MAISHA = `${API_BASE}pay/`;
    const response = await axios.post(URL_PAY_MAISHA, data);
    return response.data
}


// fuction to add recharge balance
export async function  rechargeBalanceAPI(data) {
    const URL_RECHARGE = `${API_BASE}recharge/`;
    
    try{
        const respons = await axios.post(URL_RECHARGE,data,{
    
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        })
        return respons.data

    }catch(error){
        
    }
    
}
export async function rechargeManuelAPI(data){
    const URL_RECHARGE_MANUEL = `${API_BASE}adminRecharge/`;
    try{
        const response = await axios.post(URL_RECHARGE_MANUEL,data,{
          headers :{
            'Authorization':`Bearer ${localStorage.getItem('token')}`
          }
        })
        return response.data;
    }catch(error){
         console.error(
            'Erreur lors de la recharge manuelle:',
            error.response?.data || error
        );
        throw error;
    }
}


// function to fetch payement trans
export async function fetchPayements(){
   
    const  URL_PAY_LIST =  `${API_BASE}pay/list/`;

    try{
        const response = await axios.get(URL_PAY_LIST, {
            headers:{
                'Authorization':`Bearer ${localStorage.getItem('token')}`
            }
        });
        return response.data.results;
    }catch(error){
        console.error('errer', error);
    }

}