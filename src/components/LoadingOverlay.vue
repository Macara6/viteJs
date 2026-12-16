




<script setup>
import ProgressBar from 'primevue/progressbar';

defineProps({
  loading: {
    type: Boolean,
    default: false
  },
  message: {
    type: String,
    default: 'Chargement des données...'
  },
  logo: {
    type: String,
    default: '/demo/bila_shop.png'
  },

  appName: {
    type: String,
    default: 'Bilasol'
  }
})

</script>

<template>
  <Transition
    appear
    enter-active-class="transition-opacity duration-300 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition-opacity duration-300 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="loading"
      class="fixed inset-0 z-[9999] flex items-center justify-center
             bg-white/70 backdrop-blur-md
             dark:bg-slate-950/70"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div class="loading-content flex flex-col items-center px-6 text-center">

        <!-- Logo -->
        <div class="relative flex items-center justify-center">
          <div
            class="absolute inset-0 rounded-full bg-primary/20
                   blur-2xl animate-pulse"
          ></div>

          <img
            :src="logo"
            :alt="appName"
            class="relative h-20 w-auto select-none object-contain
                   drop-shadow-lg"
            draggable="false"
          />
        </div>

        <!-- Nom de l'application -->
    
        <!-- Message dynamique -->
        <p class="m-0 mt-2 text-sm text-muted-color">
          {{ message }}
        </p>

        <!-- Barre de progression -->
        <ProgressBar
          mode="indeterminate"
          class="mt-6 w-48"
          style="height: 4px"
        />

        <span
          class="mt-4 text-[10px] font-semibold tracking-[0.2em]
                 text-primary/70 animate-pulse"
        >
          VEUILLEZ PATIENTER
        </span>

      </div>
    </div>
  </Transition>
</template>

<style scoped>
.loading-content {
  animation: loader-entrance 0.5s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes loader-entrance {
  from {
    opacity: 0;
    transform: translateY(15px) scale(0.94);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
</style>

