<script lang="ts">
  export let message: string = "";
  export let type: "error" | "success" | "info" = "info";
  export let visible: boolean = false;
  
  const colors = {
    error: { text: "text-red-400", border: "border-red-400" },
    success: { text: "text-green-400", border: "border-green-400" },
    info: { text: "text-blue-400", border: "border-blue-400" }
  };
</script>

{#if visible}
  <div class="fixed top-4 right-4 z-50 animate-slide-in">
    <div class="bg-black/80 backdrop-blur-sm border {colors[type].border} {colors[type].text} px-6 py-3 rounded-lg shadow-lg flex items-center gap-3">
      <span>{message}</span>
      <button on:click={() => visible = false} class="{colors[type].text} opacity-80 hover:opacity-100 transition-opacity bg-transparent">
        ❌
      </button>
    </div>
  </div>
{/if}

<style>
  @keyframes slide-in {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  .animate-slide-in {
    animation: slide-in 0.3s ease-out;
  }
</style>