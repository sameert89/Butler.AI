<script lang="ts">
  import { onMount } from 'svelte';
  import { ollamaService, type OllamaModel } from '$lib/services/ollama';
  
  export let isOpen = false;
  export let selectedVoice = "af_nicole";
  export let selectedBackground = "gradient-dark";
  export let selectedPose = "neutral";
  export let selectedModel = "daenerys"; // 3D Avatar model
  export let selectedAction = "";
  export let selectedOllamaModel = ""; // AI model
  export let systemPrompt = "You are a helpful AI assistant. Keep your responses concise and engaging. Respond in a friendly, conversational tone.";
  
  let ollamaModels: OllamaModel[] = [];
  let loadingModels = false;
  
  const voices = [
    { value: "af_nicole", label: "Nicole (Female)" },
    { value: "af_bella", label: "Bella (Female)" },
    { value: "am_fenrir", label: "Fenrir (Male)" },
    { value: "am_adam", label: "Adam (Male)" }
  ];
  
  const backgrounds = [
    { value: "gradient-dark", label: "Dark Gradient" },
    { value: "gradient-purple", label: "Purple Haze" },
    { value: "gradient-blue", label: "Ocean Blue" },
    { value: "solid-black", label: "Pure Black" },
    { value: "random", label: "Random Picsum" }
  ];
  
  const poses = [
    { value: "neutral", label: "Neutral" },
    { value: "happy", label: "Happy" },
    { value: "sad", label: "Surprised" },
    { value: "angry", label: "Angry" },
    { value: "fear", label: "Fear" },
    { value: "disgust", label: "Disgusted" },
    { value: "love", label: "Loving" },
    { value: "sleep", label: "Sleep" }
  ];
  
  const models = [
    { value: "daenerys", label: "Daenerys", gender: "F" },
    { value: "quinn", label: "Quinn", gender: "F" },
    { value: "david", label: "David", gender: "M" }
  ];

  const actions = [
    { value: "bhangra", label: "Bhangra"},
    { value: "bellydance", label: "BellyDance"},
    { value: "groove", label: "Groove"}
  ];

  const loadOllamaModels = async () => {
    loadingModels = true;
    try {
      ollamaModels = await ollamaService.listModels();
      if (ollamaModels.length > 0 && !selectedOllamaModel) {
        selectedOllamaModel = ollamaModels[0].name;
        ollamaService.setCurrentModel(selectedOllamaModel);
      }
    } catch (error) {
      console.error('Failed to load Ollama models:', error);
    } finally {
      loadingModels = false;
    }
  };

  const handleOllamaModelChange = () => {
    if (selectedOllamaModel) {
      ollamaService.setCurrentModel(selectedOllamaModel);
    }
  };

  onMount(() => {
    loadOllamaModels();
  });

  $: if (selectedOllamaModel) {
    handleOllamaModelChange();
  }
</script>

<div class="fixed right-0 top-0 h-full w-80 bg-gray-900 border-l border-gray-700 transform transition-transform duration-300 z-40 {isOpen ? 'translate-x-0' : 'translate-x-full'}">
  <div class="p-6 h-full overflow-y-auto">
    <div class="flex justify-between items-center mb-8">
      <h2 class="text-xl font-semibold text-white">Settings</h2>
      <button on:click={() => isOpen = false} class="p-2 text-gray-400 hover:text-white transition-all duration-200 bg-white/10 rounded-lg hover:bg-white/20 border border-white/20">
        ✖️
      </button>
    </div>
    
    <div class="space-y-6">
      <div>
        <label for="avatar-model" class="block text-sm font-medium text-gray-300 mb-2">Avatar Model</label>
        <select id="avatar-model" bind:value={selectedModel} class="w-full bg-gray-800/80 backdrop-blur-sm text-white border border-gray-600 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-400 transition-all duration-200">
          {#each models as model}
            <option value={model.value}>{model.label}</option>
          {/each}
        </select>
      </div>

      <div>
        <div class="flex items-center justify-between mb-2">
          <label for="ai-model" class="block text-sm font-medium text-gray-300">AI Model</label>
          <button 
            on:click={loadOllamaModels}
            disabled={loadingModels}
            class="text-xs px-2 py-1 bg-blue-600/20 text-blue-300 rounded hover:bg-blue-600/30 transition-colors disabled:opacity-50"
          >
            {loadingModels ? 'Loading...' : 'Refresh'}
          </button>
        </div>
        <select 
          id="ai-model" 
          bind:value={selectedOllamaModel} 
          disabled={loadingModels || ollamaModels.length === 0}
          class="w-full bg-gray-800/80 backdrop-blur-sm text-white border border-gray-600 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-400 transition-all duration-200 disabled:opacity-50"
        >
          {#if loadingModels}
            <option value="">Loading models...</option>
          {:else if ollamaModels.length === 0}
            <option value="">No models available</option>
          {:else}
            {#each ollamaModels as model}
              <option value={model.name}>{model.name}</option>
            {/each}
          {/if}
        </select>
        <p class="text-xs text-gray-400 mt-1">
          {ollamaModels.length} model{ollamaModels.length !== 1 ? 's' : ''} available
        </p>
      </div>

      <div>
        <label for="system-prompt" class="block text-sm font-medium text-gray-300 mb-2">System Prompt</label>
        <textarea 
          id="system-prompt"
          bind:value={systemPrompt}
          rows="4"
          placeholder="Enter system prompt to define the AI's behavior and personality..."
          class="w-full bg-gray-800/80 backdrop-blur-sm text-white border border-gray-600 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-400 transition-all duration-200 resize-vertical min-h-[100px] text-sm"
        ></textarea>
        <p class="text-xs text-gray-400 mt-1">
          Define how the AI should behave and respond to conversations
        </p>
      </div>
      
      <div>
        <label for="voice-select" class="block text-sm font-medium text-gray-300 mb-2">Voice</label>
        <select id="voice-select" bind:value={selectedVoice} class="w-full bg-gray-800/80 backdrop-blur-sm text-white border border-gray-600 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-400 transition-all duration-200">
          {#each voices as voice}
            <option value={voice.value}>{voice.label}</option>
          {/each}
        </select>
      </div>
      
      <div>
        <label for="background-select" class="block text-sm font-medium text-gray-300 mb-2">Background</label>
        <select id="background-select" bind:value={selectedBackground} class="w-full bg-gray-800/80 backdrop-blur-sm text-white border border-gray-600 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-400 transition-all duration-200">
          {#each backgrounds as bg}
            <option value={bg.value}>{bg.label}</option>
          {/each}
        </select>
      </div>
      
      <div>
        <label for="pose-select" class="block text-sm font-medium text-gray-300 mb-2">Pose</label>
        <select id="pose-select" bind:value={selectedPose} class="w-full bg-gray-800/80 backdrop-blur-sm text-white border border-gray-600 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-400 transition-all duration-200">
          {#each poses as pose}
            <option value={pose.value}>{pose.label}</option>
          {/each}
        </select>
      </div>
      <div>
        <label for="action-select" class="block text-sm font-medium text-gray-300 mb-2">Action (performed once)</label>
        <select id="action-select" bind:value={selectedAction} class="w-full bg-gray-800/80 backdrop-blur-sm text-white border border-gray-600 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-400 transition-all duration-200">
          <option value="">Select an action...</option>
          {#each actions as action}
            <option value={action.value}>{action.label}</option>
          {/each}
        </select>
      </div>
    </div>
  </div>
</div>