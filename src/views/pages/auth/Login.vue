<script setup>

import { fecthSubscriptionByUserId, login } from '@/service/Api';

import { useGlobalAlert } from '@/layout/composables/useGlobalAlert';
import { ref } from 'vue';
import { useRouter } from 'vue-router';
const router = useRouter();

const username = ref('');
const password = ref('');
const errorMessage = ref('');
const loading = ref(false);
const rememberMe = ref(false);


const { showAlert } = useGlobalAlert()

const handleLogin = async() => {
    errorMessage.value = '';

    if(!username.value || !password.value){
        errorMessage.value='Please enter both username and password';
        return;
    }

    loading.value = true; 
    
    try {

       const userData = await login(username.value, password.value, rememberMe.value); 

       if (userData && userData.token){
          let subscription = null;
            try{
              subscription = await fecthSubscriptionByUserId(userData.id)

              if( subscription && subscription.end_date){
                const today = new  Date();
                const endDate = new Date(subscription.end_date);
                const diffTime = endDate - today
                const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                if(subscription.is_free_frial){
                  if(daysRemaining > 0 && daysRemaining <= 10){
                    showAlert(`⚠️ Votre période d'essai expire dans ${daysRemaining} jour(s)`, "warning")
                  }
                }
                if(daysRemaining <= 5 && daysRemaining > 0){
                  showAlert(`⚠️ Votre abonnement expire dans ${daysRemaining} jour(s)`, "warning")
                }

               // if(daysRemaining <= 0){
                 //  showAlert(" Votre abonnement est expiré. Veuillez renouveler.", "danger")
                   //router.push('/Payment')
                  // return
               // }
                
              }
            }catch(error){
              console.log('Aucun abonnement trouvé pour cet utilisateur');
            }
            if(subscription && subscription.subscription_type ==='BASIC'){
            errorMessage.value = "Votre abonnement BASIC ne permet pas l'accès à cette application";
            return;
           }

          if(userData.is_superuser){
            router.push('/pages/Utilisateur');
            return;
          }
          console.log('userData', userData);
         switch(userData.status){
            case 'ADMIN':
                router.push('/pages/Dashboard');
              break;
            case 'CAISSIER':
              router.push('/pages/vente');
             break;

            case 'GESTIONNAIRE_STOCK':
              router.push('/pages/Produit');
              break;

            default:
                errorMessage.value = "Impossible de déterminer la page d'accueil.";
         }

       }else{
        throw new Error('Login failed: No user data returned');
       }
        
    } catch (error) {
        console.error('Login failed:', error);
        
        if (error.response && error.response.status === 401){
            errorMessage.value = "compte non trouvé";

        } else if(error.response && error.response.status ===402) {
            errorMessage.value = 'Aucun abonnement trouver pour cette utilisateur';
        } else if(error.response && error.response.status === 406) {
          errorMessage.value = "Ce compte est bloqué pour un moment";
        } else{
          errorMessage.value = "compte non trouvé";
        }

    } finally{
        loading.value = false;
    }
  
}

</script>

<!-- Remplace ton <template> ET supprime tout le bloc <style scoped> : il n'est plus nécessaire.
     Le <script> ne change pas (username, password, rememberMe, loading, errorMessage, handleLogin).
     Logo : copie bilasol-logo.svg dans /public (ou remets ton ancien chemin /demo/bila_shop.png). -->
<template>
  <div class="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-8">

    <!-- Fond discret -->
    <div class="pointer-events-none absolute -right-40 -top-40 size-[28rem] rounded-full bg-[#004D4A]/5 blur-3xl"></div>
    <div class="pointer-events-none absolute -bottom-40 -left-40 size-[24rem] rounded-full bg-[#004D4A]/5 blur-3xl"></div>

    <main class="relative z-10 w-full max-w-md">
      <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_40px_rgba(0,77,74,0.08)] sm:p-9">

        <!-- Logo + titre -->
        <header class="mb-8 text-center">
          <img
            src="/demo/bila_shop.png"
            alt="Bilasol"
            class="mx-auto mb-6 h-12 w-auto select-none object-contain sm:h-14"
          />
          <h1 class="m-0 text-2xl font-bold tracking-tight text-slate-900">Connexion</h1>
          <p class="m-0 mt-1.5 text-sm text-slate-500">Accédez à votre espace Bila-Sol</p>
        </header>

        <!-- Erreur -->
        <Transition
          enter-active-class="transition duration-300 ease-out"
          enter-from-class="opacity-0 -translate-y-1"
          leave-active-class="transition duration-200 ease-in"
          leave-to-class="opacity-0"
        >
          <div
            v-if="errorMessage"
            class="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-600"
            role="alert"
          >
            <i class="pi pi-exclamation-triangle mt-0.5 shrink-0"></i>
            <span>{{ errorMessage }}</span>
          </div>
        </Transition>

        <!-- Formulaire (Entrée = connexion) -->
        <form class="flex flex-col gap-5" novalidate @submit.prevent="handleLogin">

          <!-- Identifiant -->
          <div class="flex flex-col gap-2">
            <label for="username" class="text-sm font-medium text-slate-700">Nom d'utilisateur</label>
            <InputText
              id="username"
              v-model="username"
              fluid
              autocomplete="username"
              placeholder="Entrez votre nom d'utilisateur"
              class="!h-12 !rounded-xl !border-slate-200 !bg-slate-50 !text-sm focus:!border-[#004D4A] focus:!bg-white focus:!ring-2 focus:!ring-[#004D4A]/15"
            />
          </div>

          <!-- Mot de passe -->
          <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between">
              <label for="password" class="text-sm font-medium text-slate-700">Mot de passe</label>
              <RouterLink
                to="/reset"
                class="text-xs font-semibold text-[#004D4A] no-underline hover:underline"
              >
                Mot de passe oublié ?
              </RouterLink>
            </div>
            <Password
              inputId="password"
              v-model="password"
              fluid
              toggleMask
              :feedback="false"
              autocomplete="current-password"
              placeholder="Entrez votre mot de passe"
              inputClass="!h-12 !rounded-xl !border-slate-200 !bg-slate-50 !text-sm focus:!border-[#004D4A] focus:!bg-white focus:!ring-2 focus:!ring-[#004D4A]/15"
            />
          </div>

          <!-- Se souvenir de moi -->
          <label for="rememberMe" class="flex cursor-pointer select-none items-center gap-2.5 text-sm text-slate-600">
            <input
              id="rememberMe"
              v-model="rememberMe"
              type="checkbox"
              class="size-4 cursor-pointer rounded accent-[#004D4A]"
            />
            Se souvenir de moi
          </label>

          <!-- Bouton -->
          <Button
            type="submit"
            :label="loading ? 'Connexion…' : 'Se connecter'"
            icon="pi pi-sign-in"
            :loading="loading"
            :disabled="loading"
            fluid
            class="!h-12 !rounded-xl !border-[#004D4A] !bg-[#004D4A] !text-sm !font-semibold hover:!border-[#006660] hover:!bg-[#006660]"
          />
        </form>

        <!-- Liens secondaires -->
        <div class="mt-7 flex flex-col items-center gap-2 border-t border-slate-100 pt-6 text-sm">
          <p class="m-0 text-slate-500">
            Pas encore de compte ?
            <RouterLink to="/signup" class="font-semibold text-[#004D4A] no-underline hover:underline">
              Créer un compte
            </RouterLink>
          </p>
          <RouterLink
            to="/Payment"
            class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 no-underline transition hover:text-[#004D4A]"
          >
            <i class="pi pi-refresh text-[11px]"></i>
            Réabonnement
          </RouterLink>
        </div>
      </div>

      <p class="m-0 mt-6 text-center text-xs text-slate-400">
        © 2026 BilaTech — Tous droits réservés
      </p>
    </main>
  </div>
</template>