
import axios from "axios";
import { API_BASE } from "./api_base";

const FISCAL_URL = `${API_BASE}fiscal/V1/`;

/**
 * Configuration commune des requêtes fiscales.
 */
const authConfig = () => {
    const token = localStorage.getItem("token");

    return {
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
        timeout: 120000,
    };
};

/**
 * Gestion centralisée des erreurs API.
 */
export function getFiscalError(error) {
    const data = error.response?.data;
    const status = error.response?.status;

    if (!error.response) {
        if (error.code === "ECONNABORTED") {
            return "Le délai d'attente est dépassé. Vérifiez le statut de la facture avant de réessayer.";
        }

        return "Impossible de contacter le serveur. Vérifiez votre connexion Internet.";
    }

    if (status === 400) {
        if (typeof data === "string") return data;

        if (data?.errors) {
            return Object.values(data.errors).flat().join(" ");
        }

        return data?.message ||
            data?.detail ||
            "Les données envoyées sont invalides.";
    }

    if (status === 401) {
        return "Votre session a expiré. Veuillez vous reconnecter.";
    }

    if (status === 403) {
        return data?.message ||
            "Vous n'avez pas l'autorisation d'effectuer cette opération.";
    }

    if (status === 404) {
        return data?.message || "La facture ou la ressource demandée est introuvable.";
    }

    if (status >= 500) {
        return data?.message ||
            "Une erreur interne est survenue. Veuillez réessayer ultérieurement.";
    }

    return data?.message ||
        data?.detail ||
        error.message ||
        "Une erreur inattendue est survenue.";
}

/* =====================================================
   CONFIGURATION FISCALE
===================================================== */

/**
 * Récupérer les configurations fiscales.
 */
export async function getFiscalConfigurations() {
    return axios.get(`${FISCAL_URL}config/`, authConfig());
}

/**
 * Récupérer une configuration par son identifiant.
 */
export async function getFiscalConfiguration(id) {
    return axios.get(`${FISCAL_URL}config/${id}/`, authConfig());
}

/**
 * Créer une configuration fiscale.
 */
export async function createFiscalConfiguration(data) {
    return axios.post(`${FISCAL_URL}config/`, data, authConfig());
}

/**
 * Modifier une configuration fiscale.
 */
export async function updateFiscalConfiguration(id, data) {
    return axios.patch(`${FISCAL_URL}config/${id}/`, data, authConfig());
}

/* =====================================================
   GESTION DES ACCÈS
===================================================== */

/**
 * Récupérer les accès accordés aux caissiers.
 */
export async function getFiscalAccesses() {
    return axios.get(`${FISCAL_URL}accesses/`, authConfig());
}

/**
 * Autoriser un utilisateur à utiliser la configuration.
 */
export async function createFiscalAccess(data) {
    return axios.post(`${FISCAL_URL}accesses/`, data, authConfig());
}

/**
 * Modifier les permissions d'un accès.
 */
export async function updateFiscalAccess(id, data) {
    return axios.patch(`${FISCAL_URL}accesses/${id}/`, data, authConfig());
}

/**
 * Révoquer un accès.
 */
export async function deleteFiscalAccess(id) {
    return axios.delete(`${FISCAL_URL}accesses/${id}/`, authConfig());
}

/* =====================================================
   CONNEXION DGI
===================================================== */

/**
 * Tester la connexion au serveur e-MCF de la DGI.
 */
export async function testFiscalConnection(id) {
    const response = await axios.post(
        `${FISCAL_URL}config/${id}/test-connection/`,
        {},
        authConfig()
    );

    return response.data;
}

/* =====================================================
   RÉFÉRENTIELS FISCAUX
===================================================== */

/**
 * Synchroniser les référentiels DGI.
 */
export async function syncFiscalReferences(id) {
    const response = await axios.post(
        `${FISCAL_URL}config/${id}/sync-references/`,
        {},
        authConfig()
    );

    return response.data;
}

/**
 * Récupérer les référentiels fiscaux.
 */
export async function getFiscalReferences(id) {
    const response = await axios.get(
        `${FISCAL_URL}config/${id}/references/`,
        authConfig()
    );

    return response.data;
}

/* =====================================================
   NORMALISATION DES FACTURES
===================================================== */

/**
 * Normaliser et confirmer une facture auprès de la DGI.
 *
 * Workflow backend :
 * 1. Préparation du payload.
 * 2. Transmission à la DGI.
 * 3. Vérification des montants.
 * 4. Confirmation définitive.
 * 5. Enregistrement des informations fiscales.
 *
 * @param {number|string} invoiceId Identifiant de la facture.
 * @returns {Promise<Object>} Réponse finale du backend.
 */
export async function normalizeInvoice(invoiceId) {
    if (!invoiceId) {
        throw new Error("L'identifiant de la facture est obligatoire.");
    }

    try {
        const response = await axios.post(
            `${FISCAL_URL}invoices/normalize/`,
            {
                invoice_id: invoiceId,
            },
            authConfig()
        );

        const result = response.data;

        // Ne considérer la facture comme normalisée
        // qu'après confirmation effective de la DGI.
        if (
            result.success !== true ||
            result.status !== "CONFIRMED"
        ) {
            const error = new Error(
                result.message || "La facture n'a pas été confirmée par la DGI."
            );

            error.data = result;
            throw error;
        }

        return result;

    } catch (error) {
        console.error(
            "Erreur de normalisation fiscale :",
            error.response?.data || error.data || error.message
        );

        // Préserver la réponse métier du backend.
        if (error.response?.data) {
            error.message = getFiscalError(error);
            error.data = error.response.data;
        }

        throw error;
    }
}
