
<script setup>
import { useToast } from 'primevue/usetoast';
import { computed, onMounted, reactive, ref } from 'vue';

import {
    createFiscalConfiguration,
    getFiscalConfigurations,
    getFiscalError,
    getFiscalReferences,
    syncFiscalReferences,
    testFiscalConnection,
    updateFiscalConfiguration
} from '@/service/FiscalService';


// charger le profil de l'utilisateur connecter 
import { fetchUserProfilById } from '@/service/Api';


// variable de test 
const testingConnection = ref(false);
const testResult = ref(null);
const testError = ref(null);
// fin 



const toast = useToast();

const loading = ref(false);
const saving = ref(false);
const configurationId = ref(null);


// Référentiels fiscaux DGI
const loadingReferences = ref(false);
const fiscalReferences = ref(null);
const referencesError = ref(null);
// fin 


const isEditing = computed(() => configurationId.value !== null);

const form = reactive({
    nif: '',
    isf: '',
    nim: '',
    token_valid_until: null,
    security_key: '',
    shop_name: '',
    address1: '',
    address2: '',
    address3: '',
    contact1: '',
    contact2: '',
    environment: 'TEST'
});

const errors = reactive({});

const environments = [
    { label: 'Environnement de test', value: 'TEST' },
    { label: 'Environnement de production', value: 'PRODUCTION' }
];

function resetErrors() {
    Object.keys(errors).forEach(key => delete errors[key]);
}

function fillForm(data) {
    configurationId.value = data.id;

    Object.keys(form).forEach(key => {
        if (key === 'security_key') {
            form[key] = '';
        } else {
            form[key] = data[key] ?? '';
        }
    });
}

async function loadConfiguration() {
    loading.value = true;

    try {
        const response = await getFiscalConfigurations();

        const results = Array.isArray(response.data)
            ? response.data
            : response.data.results ?? [];

        if (results.length > 0) {
            fillForm(results[0]);
        } else {
            configurationId.value = null;
        }

    } catch (error) {
        toast.add({
            severity: 'error',
            summary: 'Erreur',
            detail: getFiscalError(error),
            life: 4000
        });
    } finally {
        loading.value = false;
    }
}

function validateForm() {
    resetErrors();

    if (!form.nif.trim()) {
        errors.nif = 'Le NIF est obligatoire.';
    } else if (!/^[A-Za-z0-9]{9}$/.test(form.nif.trim())) {
        errors.nif = 'Le NIF doit contenir 9 caractères alphanumériques.';
    }

    if (!form.isf.trim()) {
        errors.isf = "L'ISF est obligatoire.";
    } else if (!/^[A-Z]{3}-[A-Z]{3}-\d{2}$/.test(form.isf.trim())) {
        errors.isf = "Format ISF invalide. Exemple : AAA-BBB-01.";
    }

    if (!form.shop_name.trim()) {
        errors.shop_name = "Le nom de l'entreprise est obligatoire.";
    }

    if (!form.contact1.trim()) {
        errors.contact1 = 'Le premier contact est obligatoire.';
    }

    if (!isEditing.value && !form.security_key) {
        errors.security_key = 'La clé de sécurité est obligatoire.';
    }

    return Object.keys(errors).length === 0;
}
async function saveConfiguration() {
    if (!validateForm()) {
        toast.add({
            severity: 'warn',
            summary: 'Formulaire incomplet',
            detail: 'Vérifie les champs obligatoires.',
            life: 3500
        });
        return;
    }

    saving.value = true;

    try {
        const payload = {
            nif: form.nif.trim(),
            isf: form.isf.trim(),
            shop_name: form.shop_name,
            address1: form.address1,
            address2: form.address2,
            address3: form.address3,
            contact1: form.contact1,
            contact2: form.contact2,
            environment: form.environment
        };

        // La clé est envoyée à la création.
        // En modification, elle est envoyée uniquement
        // si l'utilisateur saisit une nouvelle clé.
        if (form.security_key) {
            payload.security_key = form.security_key;
        }

        if (isEditing.value) {
            await updateFiscalConfiguration(
                configurationId.value,
                payload
            );
        } else {
            await createFiscalConfiguration(payload);
        }

        toast.add({
            severity: 'success',
            summary: 'Succès',
            detail: isEditing.value
                ? 'Configuration fiscale modifiée.'
                : 'Configuration fiscale créée.',
            life: 3500
        });

        form.security_key = '';

        await loadInitialData();

    } catch (error) {
        toast.add({
            severity: 'error',
            summary: 'Enregistrement impossible',
            detail: getFiscalError(error),
            life: 5000
        });
    } finally {
        saving.value = false;
    }
}
// recuperer le profil de l'utilisateur connecter
async function loadUserProfile() {
  try {
    const userId = localStorage.getItem('id');

    if (!userId) return;

    const profiles = await fetchUserProfilById(userId);

    if (!Array.isArray(profiles) || profiles.length === 0) return;

    const profile = profiles[0];

    form.shop_name = profile.entrep_name || '';
    form.address1 = profile.adress || '';
    form.contact1 = profile.phone_number || '';

    // Le numéro d'impôt peut correspondre au NIF
    form.nif = profile.impot_number || '';

  } catch (error) {
    console.error('Erreur chargement profil :', error);
  }
}
// test connexion du seveur e-MCF de la DGI
async function handleTestConnection() {
    if (!configurationId.value) {
        toast.add({
            severity: 'warn',
            summary: 'Configuration requise',
            detail: 'Enregistre d’abord ta configuration fiscale.',
            life: 4000
        });
        return;
    }

    testingConnection.value = true;
    testResult.value = null;
    testError.value = null;

    try {
        const response = await testFiscalConnection(
            configurationId.value
        );

        testResult.value = response;

        toast.add({
            severity: response.success ? 'success' : 'error',
            summary: response.success
                ? 'Connexion réussie'
                : 'Échec de connexion',
            detail: response.message,
            life: 5000
        });
        await loadFiscalReferences(false);
        loadInitialData()
    } catch (error) {
        testError.value =
            error.response?.data ||
            {
                success: false,
                message: error.message || 'Erreur de connexion au backend.'
            };

        toast.add({
            severity: 'error',
            summary: 'Erreur e-MCF',
            detail: testError.value.message || 'Le test a échoué.',
            life: 6000
        });
    } finally {
        testingConnection.value = false;
    }
}

function formatTokenDate(date) {
    if (!date) return 'Non disponible';

    return new Date(date).toLocaleString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function copyFiscalValue(value) {
    navigator.clipboard.writeText(value);

    toast.add({
        severity: 'success',
        summary: 'Copié',
        detail: 'Le NIM a été copié.',
        life: 3000
    });
}


// Charger les référentiels fiscaux synchronisés avec la DGI

async function loadFiscalReferences(showToast = true) {
    if (!configurationId.value) {
        toast.add({
            severity: 'warn',
            summary: 'Configuration requise',
            detail: 'Enregistre d’abord ta configuration fiscale.',
            life: 4000
        });
        return;
    }

    loadingReferences.value = true;
    referencesError.value = null;

    try {
        const response = await getFiscalReferences(
            configurationId.value
        );

        if (!response.success) {
            throw new Error(
                response.message || 'Impossible de charger les référentiels.'
            );
        }

        fiscalReferences.value = response.references;

        if (showToast) {
            toast.add({
                severity: 'success',
                summary: 'Référentiels chargés',
                detail: 'Les référentiels fiscaux sont disponibles.',
                life: 3500
            });
        }

    } catch (error) {
        referencesError.value = getFiscalError(error);

        if (showToast) {
            toast.add({
                severity: 'error',
                summary: 'Erreur de chargement',
                detail: referencesError.value,
                life: 5000
            });
        }

    } finally {
        loadingReferences.value = false;
    }
}


const syncingReferences = ref(false);

async function handleSyncFiscalReferences() {
    if (!configurationId.value) {
        toast.add({
            severity: 'warn',
            summary: 'Configuration requise',
            detail: 'Enregistre d’abord ta configuration fiscale.',
            life: 4000
        });
        return;
    }

    syncingReferences.value = true;

    try {
        const result = await syncFiscalReferences(
            configurationId.value
        );

        // Recharger les données, même en cas de succès partiel.
        if (result.success || result.partial_success) {
            await loadFiscalReferences(false);
        }

        toast.add({
            severity: result.success
                ? 'success'
                : result.partial_success
                    ? 'warn'
                    : 'error',
            summary: result.success
                ? 'Synchronisation terminée'
                : result.partial_success
                    ? 'Synchronisation partielle'
                    : 'Échec de synchronisation',
            detail: result.message,
            life: 5000
        });

    } catch (error) {
        toast.add({
            severity: 'error',
            summary: 'Erreur de synchronisation',
            detail: getFiscalError(error),
            life: 5000
        });

    } finally {
        syncingReferences.value = false;
    }
}


async function loadInitialData() {
  await loadUserProfile();
  await loadConfiguration();
}

onMounted(loadInitialData);

</script>

<!--
  Remplace uniquement ton bloc <template>. Le <script> ne change pas, sauf si tes composants
  PrimeVue ne sont pas enregistrés globalement : dans ce cas ajoute l'import de
  IconField et InputIcon (nouveaux), en plus de ceux que tu as déjà.

    import IconField from 'primevue/iconfield';
    import InputIcon from 'primevue/inputicon';

  Aucun <style> : tout le design passe par Tailwind (+ le plugin tailwindcss-primeui
  pour les classes bg-primary, text-muted-color, border-surface, etc.).
-->

<template>
    <div class="w-full">
        <div class="overflow-hidden rounded-xl border border-surface-200 bg-surface-0 shadow-sm dark:border-surface-700 dark:bg-surface-900">

            <!-- EN-TÊTE -->
            <header class="flex flex-wrap items-center gap-4 border-b border-surface-200 px-5 py-5 dark:border-surface-700 sm:px-8">
                <span class="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <i class="pi pi-receipt text-xl"></i>
                </span>

                <div class="min-w-0 flex-1">
                    <h2 class="m-0 text-xl font-bold text-surface-900 dark:text-surface-0">
                        Configuration fiscale
                    </h2>
                    <p class="m-0 mt-0.5 text-sm text-muted-color">
                        Informations de votre entreprise et paramètres e-MCF.
                    </p>
                </div>

                <Tag
                    :severity="isEditing ? 'success' : 'warn'"
                    :value="isEditing ? 'Configuration enregistrée' : 'Non configurée'"
                    :icon="isEditing ? 'pi pi-check-circle' : 'pi pi-exclamation-circle'"
                />
            </header>

            <div class="px-5 pt-6 sm:px-8">
                <Message severity="info" :closable="false">
                    Les informations de l'entreprise proviennent de votre profil.
                    Elles sont affichées en lecture seule.
                </Message>
            </div>

            <!-- CHARGEMENT -->
            <div v-if="loading" class="flex flex-col items-center gap-3 py-16 text-sm text-muted-color">
                <ProgressSpinner style="width: 2.5rem; height: 2.5rem" strokeWidth="4" />
                <span>Chargement des informations…</span>
            </div>

            <form v-else novalidate @submit.prevent="saveConfiguration">

                <!-- 1. INFORMATIONS DE L'ENTREPRISE -->
                <section class="grid gap-6 border-b border-surface-200 px-5 py-8 dark:border-surface-700 sm:px-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">

                    <div>
                        <h3 class="flex items-center gap-2 text-base font-semibold text-surface-900 dark:text-surface-0">
                            <i class="pi pi-building text-primary"></i>
                            Informations de l'entreprise
                        </h3>
                        <p class="mt-1.5 text-sm leading-relaxed text-muted-color">
                            Informations récupérées automatiquement depuis votre profil.
                        </p>
                        <Tag class="mt-3" severity="info" value="Lecture seule" icon="pi pi-lock" />
                    </div>

                    <div class="grid gap-x-6 gap-y-5 sm:grid-cols-2">

                        <div class="flex flex-col gap-2 sm:col-span-2">
                            <label for="shop_name" class="text-sm font-semibold">
                                Nom de l'entreprise
                            </label>
                            <InputText
                                id="shop_name"
                                v-model="form.shop_name"
                                fluid
                                readonly
                            />
                        </div>

                        <div class="flex flex-col gap-2 sm:col-span-2">
                            <label for="address1" class="text-sm font-semibold">
                                Adresse
                            </label>
                            <InputText
                                id="address1"
                                v-model="form.address1"
                                fluid
                                readonly
                            />
                        </div>

                        <div class="flex flex-col gap-2">
                            <label for="contact1" class="text-sm font-semibold">
                                Numéro de téléphone
                            </label>
                            <IconField>
                                <InputIcon class="pi pi-phone" />
                                <InputText
                                    id="contact1"
                                    v-model="form.contact1"
                                    fluid
                                    readonly
                                />
                            </IconField>
                        </div>

                            <!-- NIF -->
                        <div class="flex flex-col gap-2">
                            <label for="nif" class="text-sm font-semibold">
                                Numéro d'identification fiscale (NIF)
                            </label>
                            <IconField>
                                <InputIcon class="pi pi-id-card" />
                                <InputText
                                    id="nif"
                                    v-model="form.nif"
                                    fluid
                                    readonly
                                />
                            </IconField>
                        </div>

                    </div>
                </section>

                <!-- 2. IDENTIFICATION FISCALE -->
               <section class="grid gap-6 border-b border-surface-200 px-5 py-8 dark:border-surface-700 sm:px-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">

                    <div>
                        <h3 class="flex items-center gap-2 text-base font-semibold text-surface-900 dark:text-surface-0">
                            <i class="pi pi-shield text-primary"></i>
                            Identification fiscale
                        </h3>
                        <p class="mt-1.5 text-sm leading-relaxed text-muted-color">
                            Renseignez les identifiants nécessaires à la connexion au système e-MCF.
                        </p>
                    </div>

                    <div class="grid gap-x-6 gap-y-5 sm:grid-cols-2">

                        <!-- ISF -->
                        <div class="flex flex-col gap-2">
                            <label for="isf" class="text-sm font-semibold">
                                ISF <span class="text-red-500">*</span>
                            </label>

                            <InputText
                                id="isf"
                                v-model="form.isf"
                                fluid
                                :invalid="!!errors.isf"
                                placeholder="Saisir l'ISF"
                                class="tabular-nums tracking-wide"
                            />

                            <small v-if="errors.isf" class="text-red-500">
                                {{ errors.isf }}
                            </small>
                            <small v-else class="text-muted-color">
                                Identifiant du système de facturation.
                            </small>
                        </div>

                        <!-- Clé de sécurité -->
                        <div class="flex flex-col gap-2">
                            <label for="security_key" class="text-sm font-semibold">
                                Clé de sécurité <span class="text-red-500">*</span>
                            </label>

                            <Password
                                inputId="security_key"
                                v-model="form.security_key"
                                fluid
                                toggleMask
                                :feedback="false"
                                :invalid="!!errors.security_key"
                                placeholder="Saisir la clé de sécurité"
                            />

                            <small v-if="errors.security_key" class="text-red-500">
                                {{ errors.security_key }}
                            </small>
                            <small v-else class="text-muted-color">
                                Clé d'accès fournie pour le service e-MCF.
                            </small>
                        </div>

                        <!-- Informations retournées par la DGI -->
                        <div
                            v-if="form.nim || form.token_valid_until"
                            class="sm:col-span-2 mt-2 rounded-xl border border-surface-200 bg-surface-50 p-4 dark:border-surface-700 dark:bg-surface-800"
                        >
                            <div class="mb-4 flex items-center gap-2">
                                <i class="pi pi-verified text-blue-500"></i>
                                <span class="text-sm font-semibold text-surface-900 dark:text-surface-0">
                                    Informations fiscales retournées par la DGI
                                </span>
                                <Tag value="Vérifié" severity="success" />
                            </div>

                            <div class="grid gap-4 sm:grid-cols-2">

                                <!-- NIM -->
                                <div class="flex flex-col gap-1">
                                    <span class="text-xs text-muted-color">
                                        Numéro d'identification machine (NIM)
                                    </span>

                                    <div class="flex items-center gap-2">
                                        <span class="font-semibold text-surface-900 dark:text-surface-0 tabular-nums">
                                            {{ form.nim || 'Non disponible' }}
                                        </span>

                                        <Button
                                            v-if="form.nim"
                                            icon="pi pi-copy"
                                            text
                                            rounded
                                            size="small"
                                            severity="secondary"
                                            @click="copyFiscalValue(form.nim)"
                                        />
                                    </div>
                                </div>

                                <!-- Expiration du token -->
                                <div class="flex flex-col gap-1">
                                    <span class="text-xs text-muted-color">
                                        Date d'expiration du token
                                    </span>

                                    <span class="font-semibold text-surface-900 dark:text-surface-0">
                                        {{ formatTokenDate(form.token_valid_until) }}
                                    </span>
                                </div>

                            </div>
                        </div>

                    </div>
                </section>
                <!-- 3. ENVIRONNEMENT -->
                <section class="grid gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">

                    <div>
                        <h3 class="flex items-center gap-2 text-base font-semibold text-surface-900 dark:text-surface-0">
                            <i class="pi pi-globe text-primary"></i>
                            Environnement e-MCF
                        </h3>
                        <p class="mt-1.5 text-sm leading-relaxed text-muted-color">
                            Choisissez l'environnement utilisé pour vos opérations.
                        </p>
                    </div>

                    <div class="flex flex-col gap-5">
                        <div class="flex flex-col gap-2 sm:max-w-sm">
                            <label for="environment" class="text-sm font-semibold">
                                Environnement
                            </label>

                            <Select
                                inputId="environment"
                                v-model="form.environment"
                                :options="environments"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Choisir un environnement"
                                fluid
                            />
                        </div>

                        <Message
                            :severity="form.environment === 'TEST' ? 'info' : 'warn'"
                            :closable="false"
                        >
                            {{
                                form.environment === 'TEST'
                                    ? 'Environnement de test : les opérations ne sont pas des factures définitives.'
                                    : 'Environnement de production : les opérations sont transmises à la DGI.'
                            }}
                        </Message>
                    </div>
                </section>


                <!-- 4. REFERENTIELS FISCAUX DGI -->
                <section
                    class="grid gap-6 border-t border-surface-200 px-5 py-8
                        dark:border-surface-700 sm:px-8
                        lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12"
                >
                    <!-- Introduction -->
                    <div>
                        <h3 class="flex items-center gap-2 text-base font-semibold
                                text-surface-900 dark:text-surface-0">
                            <i class="pi pi-database text-primary"></i>
                            Référentiels fiscaux DGI
                        </h3>

                        <p class="mt-1.5 text-sm leading-relaxed text-muted-color">
                            Consulte les données fiscales récupérées depuis le serveur e-MCF.
                        </p>

                        <div class="flex flex-wrap gap-3">
                            <Button
                                label="Synchroniser avec la DGI"
                                icon="pi pi-sync"
                                :loading="syncingReferences"
                                :disabled="syncingReferences || loadingReferences"
                                @click="handleSyncFiscalReferences"
                            />

                            <Button
                                label="Charger les référentiels"
                                icon="pi pi-download"
                                severity="secondary"
                                outlined
                                :loading="loadingReferences"
                                :disabled="loadingReferences || syncingReferences"
                                @click="loadFiscalReferences"
                            />
                        </div>
                    </div>

                    <!-- Contenu -->
                    <div class="flex flex-col gap-5">

                        <Message
                            v-if="referencesError"
                            severity="error"
                            :closable="false"
                        >
                            {{ referencesError }}
                        </Message>

                        <div
                            v-if="loadingReferences"
                            class="flex items-center justify-center gap-3 py-8"
                        >
                            <ProgressSpinner
                                style="width: 2rem; height: 2rem"
                                strokeWidth="4"
                            />
                            <span class="text-sm text-muted-color">
                                Chargement des référentiels...
                            </span>
                        </div>

                        <Message
                            v-else-if="!fiscalReferences"
                            severity="info"
                            :closable="false"
                        >
                            Clique sur « Charger les référentiels » pour afficher les données DGI.
                        </Message>

                        <template v-else>

                            <!-- GROUPES DE TAXATION -->
                            <Card>
                                <template #title>
                                    <div class="flex items-center gap-2">
                                        <i class="pi pi-percentage text-primary"></i>
                                        Groupes de taxation
                                    </div>
                                </template>

                                <template #content>
                                    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                                        <div
                                            v-for="(rate, group) in fiscalReferences.taxGroups?.data"
                                            :key="group"
                                            class="rounded-lg border border-surface-200
                                                bg-surface-50 p-3
                                                dark:border-surface-700 dark:bg-surface-800"
                                        >
                                            <div class="text-xs text-muted-color">
                                                Groupe {{ group.toUpperCase() }}
                                            </div>

                                            <div class="mt-1 text-xl font-bold text-primary">
                                                {{ rate }} %
                                            </div>
                                        </div>
                                    </div>
                                </template>
                            </Card>

                            <!-- TYPES DE FACTURES -->
                            <Card>
                                <template #title>
                                    <i class="pi pi-receipt mr-2 text-primary"></i>
                                    Types de factures
                                </template>

                                <template #content>
                                    <div class="flex flex-col gap-2">
                                        <div
                                            v-for="item in fiscalReferences.invoiceTypes?.data"
                                            :key="item.type"
                                            class="flex flex-wrap items-center justify-between
                                                gap-2 border-b border-surface-200 py-2
                                                dark:border-surface-700"
                                        >
                                            <Tag :value="item.type" severity="info" />
                                            <span class="text-sm">{{ item.description }}</span>
                                        </div>
                                    </div>
                                </template>
                            </Card>

                            <!-- TYPES DE PAIEMENT -->
                            <Card>
                                <template #title>
                                    <i class="pi pi-wallet mr-2 text-primary"></i>
                                    Types de paiement
                                </template>

                                <template #content>
                                    <div class="flex flex-wrap gap-2">
                                        <Tag
                                            v-for="item in fiscalReferences.paymentTypes?.data"
                                            :key="item.type"
                                            :value="item.description"
                                            severity="secondary"
                                        />
                                    </div>
                                </template>
                            </Card>

                            <!-- TYPES DE CLIENTS -->
                            <Card>
                                <template #title>
                                    <i class="pi pi-users mr-2 text-primary"></i>
                                    Types de clients
                                </template>

                                <template #content>
                                    <div class="flex flex-col gap-2">
                                        <div
                                            v-for="item in fiscalReferences.clientTypes?.data"
                                            :key="item.type"
                                            class="flex items-center justify-between gap-2"
                                        >
                                            <Tag :value="item.type" severity="info" />
                                            <span class="text-sm">{{ item.description }}</span>
                                        </div>
                                    </div>
                                </template>
                            </Card>

                            <!-- TYPES DE REFERENCES -->
                            <Card>
                                <template #title>
                                    <i class="pi pi-link mr-2 text-primary"></i>
                                    Types de références
                                </template>

                                <template #content>
                                    <div class="flex flex-wrap gap-2">
                                        <Tag
                                            v-for="item in fiscalReferences.referenceTypes?.data"
                                            :key="item.type"
                                            :value="`${item.type} - ${item.description}`"
                                            severity="secondary"
                                        />
                                    </div>
                                </template>
                            </Card>

                            <!-- TYPES D'ARTICLES -->
                            <Card>
                                <template #title>
                                    <i class="pi pi-box mr-2 text-primary"></i>
                                    Types d'articles
                                </template>

                                <template #content>
                                    <div class="flex flex-wrap gap-2">
                                        <Tag
                                            v-for="item in fiscalReferences.itemTypes?.data"
                                            :key="item.type"
                                            :value="`${item.type} - ${item.description}`"
                                            severity="success"
                                        />
                                    </div>
                                </template>
                            </Card>

                            <!-- TAUX DE CHANGE -->
                            <Card>
                                <template #title>
                                    <i class="pi pi-dollar mr-2 text-primary"></i>
                                    Taux de change
                                </template>

                                <template #content>
                                    <div
                                        v-for="rate in fiscalReferences.currencyRates?.data"
                                        :key="rate.type"
                                        class="flex flex-wrap items-center justify-between gap-3"
                                    >
                                        <div>
                                            <div class="font-semibold">
                                                {{ rate.type }} - {{ rate.description }}
                                            </div>

                                            <div class="text-xs text-muted-color">
                                                Date : {{ rate.date }}
                                            </div>
                                        </div>

                                        <div class="text-xl font-bold text-primary">
                                            {{ rate.rate }} CDF
                                        </div>
                                    </div>
                                </template>
                            </Card>

                        </template>
                    </div>
                </section>


                <!-- ACTIONS -->
                <footer class="flex flex-col-reverse gap-3 border-t border-surface-200 bg-surface-50 px-5 py-4 dark:border-surface-700 dark:bg-surface-800 sm:flex-row sm:justify-end sm:px-8">
                    <Button
                        label="Tester la connexion e-MCF"
                        icon="pi pi-cloud"
                        severity="info"
                        outlined
                        :loading="testingConnection"
                        :disabled="!configurationId || saving || loading"
                        @click="handleTestConnection"
                    />
                    <Button
                        type="button"
                        label="Actualiser"
                        icon="pi pi-refresh"
                        severity="secondary"
                        outlined
                        :disabled="saving"
                        @click="loadInitialData"
                    />

                    <Button
                        type="submit"
                        :label="isEditing ? 'Enregistrer les modifications' : 'Créer la configuration'"
                        icon="pi pi-save"
                        :loading="saving"
                    />

                </footer>
            </form>
        </div>
                <Card v-if="testResult || testError" class="mt-4">
            <template #title>
                <div class="flex align-items-center gap-2">
                    <i
                        :class="testResult?.success
                            ? 'pi pi-check-circle text-green-500'
                            : 'pi pi-exclamation-triangle text-red-500'"
                    />
                    Résultat du test e-MCF
                </div>
            </template>

            <template #content>
                <Message
                    v-if="testResult"
                    :severity="testResult.success ? 'success' : 'error'"
                    :closable="false"
                >
                    {{ testResult.message }}
                    <span v-if="testResult.http_status">
                        (HTTP {{ testResult.http_status }})
                    </span>
                </Message>

                <Message
                    v-if="testError"
                    severity="error"
                    :closable="false"
                >
                    {{ testError.message || 'Erreur inconnue' }}
                </Message>

                <Divider />

                <h6>Réponse du serveur</h6>

                <pre class="fiscal-response">{{ JSON.stringify(
                    testResult?.dgi_response || testError,
                    null,
                    2
                ) }}</pre>
            </template>
        </Card>
    </div>

</template>

<style scoped>
.fiscal-response {
    background: var(--surface-ground);
    padding: 1rem;
    border-radius: 8px;
    overflow-x: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-size: 0.85rem;
    max-height: 400px;
}


</style>

