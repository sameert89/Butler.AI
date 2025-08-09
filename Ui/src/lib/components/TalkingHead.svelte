<script lang="ts">
  import { onMount } from "svelte";
  import TtsVoices from "$lib/enums/tts-voices";
  import { TalkingHead } from "@met4citizen/talkinghead";
  import HeadTts from "$lib/components/HeadTts.svelte";
  import Toast from "$lib/components/Toast.svelte";
  import SettingsPanel from "$lib/components/SettingsPanel.svelte";
  import { ollamaService, type OllamaMessage } from "$lib/services/ollama";

  let head: any = null;
  let ttsRef: HeadTts;
  let isLoading = true;
  let loadingProgress = "Initializing system...";
  let settingsOpen = false;
  
  let toastMessage = "";
  let toastType: "error" | "success" | "info" = "info";
  let toastVisible = false;
  
  let selectedVoice = TtsVoices.AF_NICOLE;
  let selectedBackground = "gradient-purple";
  let selectedPose = "happy";
  let selectedModel = "daenerys";
  let selectedAction = "";
  let selectedOllamaModel = "";
  let systemPrompt = "You are a helpful AI assistant. Keep your responses concise and engaging. Respond in a friendly, conversational tone.";
  
  let textInput = "";
  let isSpeaking = false;
  let isThinking = false;
  let currentSubtitle = "";
  let ollamaOnline = false;
  let isDragging = false;
  let dragStartY = 0;
  let initialChatHeight = 0;
  let chatHeightPercent = 33; // Start at 33% height
  let chatMessages: Array<{role: 'user' | 'assistant', content: string, timestamp: Date}> = [];
  let conversationHistory: OllamaMessage[] = [
    { role: 'system', content: systemPrompt }
  ];

  // Generate random Picsum background URL
  const getRandomPicsumUrl = () => {
    const randomSeed = Math.floor(Math.random() * 1000);
    return `https://picsum.photos/1920/1080?random=${randomSeed}&blur=2`;
  };

  const backgrounds = {
    "gradient-dark": "bg-gradient-to-br from-gray-900 via-gray-800 to-black",
    "gradient-purple": "bg-gradient-to-br from-purple-900 via-gray-900 to-black",
    "gradient-blue": "bg-gradient-to-br from-blue-900 via-gray-900 to-black",
    "solid-black": "bg-black",
    "random": `bg-[url('${getRandomPicsumUrl()}')] bg-cover bg-center bg-no-repeat`
  };

  const modelConfigs: Record<string, { url: string; body: string }> = {
    "daenerys": { url: "/avatars/daenerys.glb", body: "F" },
    "quinn": { url: "/avatars/quinn.glb", body: "F" },
    "david": { url: "/avatars/david.glb", body: "M" }
  };

  const showToast = (message: string, type: "error" | "success" | "info" = "info") => {
    toastMessage = message;
    toastType = type;
    toastVisible = true;
    setTimeout(() => toastVisible = false, 3000);
  };

  const initializeAvatar = async () => {
    const nodeAvatar = document.getElementById("avatar");
    if (!nodeAvatar) {
      showToast("Critical: Avatar container not found", "error");
      return;
    }

    try {
      loadingProgress = "Creating avatar instance...";
       head = new TalkingHead(nodeAvatar, {
        ttsEndpoint: "N/A",
        lipsyncModules: [],
        cameraView: "upper",
        cameraRotateEnable: true,
        mixerGainSpeech: 3,
        cameraDistance: 4.5,
        cameraZoomEnable: true,
        cameraY: 1.2
      });

      const config = modelConfigs[selectedModel];
      loadingProgress = "Loading 3D model...";
      
      await head.showAvatar(
        {
          url: config.url,
          body: config.body,
          avatarMood: selectedPose
        },
        (ev: any) => {
          if (ev.lengthComputable) {
            const percent = Math.round((ev.loaded / ev.total) * 100);
            loadingProgress = `Loading model: ${percent}%`;
          }
        }
      );

      loadingProgress = "Initializing voice synthesis...";
      
      await ttsRef.initialize(head.audioCtx, [selectedVoice]);
      
      isLoading = false;
      showToast("System ready", "success");
      
      // Check Ollama connection and load models
      ollamaOnline = await ollamaService.checkConnection();
      if (ollamaOnline) {
        showToast("Ollama connected", "success");
        
        // Load available models
        try {
          const models = await ollamaService.listModels();
          if (models.length > 0 && !selectedOllamaModel) {
            selectedOllamaModel = models[0].name;
            ollamaService.setCurrentModel(selectedOllamaModel);
          }
        } catch (error) {
          console.error('Failed to load models:', error);
        }
      } else {
        showToast("Ollama not available - speech only mode", "info");
      }
      
    } catch (error: any) {
      isLoading = false;
      showToast(`Initialization failed: ${error.message}`, "error");
      console.error("Init error:", error);
    }
  };

  const speakText = async (text: string) => {
    if (isSpeaking || !ttsRef.isReady()) return;
    
    try {
      isSpeaking = true;
      currentSubtitle = "Synthesizing speech...";
      
      // Use the new one-shot synthesis method
      const audioMessages = await ttsRef.synthesizeComplete(text, selectedVoice);
      
      if (audioMessages.length > 0 && head) {
        currentSubtitle = "";
        
        // Process all audio chunks sequentially
        for (let i = 0; i < audioMessages.length; i++) {
          const message = audioMessages[i];
          
          if (message.type === "audio" && message.data) {
            // Use a promise to wait for the speakAudio to complete
            await new Promise<void>((resolve) => {
              let wordCount = 0;
              const onWordCallback = (word: string) => {
                currentSubtitle = word || "";
                wordCount++;
                
                // If this is the last message and we've processed some words, 
                // assume we're near the end when word is empty
                if (i === audioMessages.length - 1 && !word && wordCount > 0) {
                  setTimeout(resolve, 100); // Small delay to ensure completion
                }
              };
              
              head.speakAudio(message.data, {}, onWordCallback);
              
              // Fallback timeout in case word callback doesn't trigger resolve
              const fallbackDuration = Math.max(2000, text.length * 80);
              setTimeout(resolve, fallbackDuration);
            });
          }
        }
      }
      
      currentSubtitle = "";
      isSpeaking = false;
    } catch (error: any) {
      showToast(`Speech failed: ${error.message}`, "error");
      currentSubtitle = "";
      isSpeaking = false;
    }
  };

  const handleChat = async () => {
    if (!textInput.trim() || isThinking) return;
    
    const userMessage = textInput.trim();
    textInput = "";
    
    // Add user message to chat
    chatMessages = [...chatMessages, { 
      role: 'user', 
      content: userMessage, 
      timestamp: new Date() 
    }];
    
    // If Ollama is offline, just speak the user input
    if (!ollamaOnline) {
      await speakText(userMessage);
      return;
    }
    
    // Add to conversation history
    conversationHistory = [...conversationHistory, { role: 'user', content: userMessage }];
    
    try {
      isThinking = true;
      
      // Get AI response
      const aiResponse = await ollamaService.chat(conversationHistory);
      
      // Add AI response to chat and history
      chatMessages = [...chatMessages, { 
        role: 'assistant', 
        content: aiResponse, 
        timestamp: new Date() 
      }];
      conversationHistory = [...conversationHistory, { role: 'assistant', content: aiResponse }];
      
      // Speak the AI response
      await speakText(aiResponse);
      
    } catch (error: any) {
      const errorMsg = "I'm sorry, I'm having trouble connecting to my AI brain right now. Let me just repeat what you said.";
      showToast(`AI Error: ${error.message}`, "error");
      
      chatMessages = [...chatMessages, { 
        role: 'assistant', 
        content: errorMsg, 
        timestamp: new Date() 
      }];
      
      // Fallback to speaking user input
      await speakText(userMessage);
    } finally {
      isThinking = false;
    }
  };

  const handleKeyPress = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleChat();
    }
  };

  const clearChat = () => {
    chatMessages = [];
    conversationHistory = [{ role: 'system', content: systemPrompt }]; // Reset with current system prompt
  };

  const handleDragStart = (e: MouseEvent | TouchEvent) => {
    isDragging = true;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    dragStartY = clientY;
    initialChatHeight = chatHeightPercent;
    
    document.addEventListener('mousemove', handleDragMove, { passive: false });
    document.addEventListener('mouseup', handleDragEnd);
    document.addEventListener('touchmove', handleDragMove, { passive: false });
    document.addEventListener('touchend', handleDragEnd);
    
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragMove = (e: MouseEvent | TouchEvent) => {
    if (!isDragging) return;
    e.preventDefault();
    
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const deltaY = dragStartY - clientY; // Positive when dragging up
    const windowHeight = window.innerHeight;
    const deltaPercent = (deltaY / windowHeight) * 100;
    
    // Calculate new height based on initial height + delta
    let newHeight = initialChatHeight + deltaPercent;
    newHeight = Math.max(15, Math.min(85, newHeight)); // Clamp between 15% and 85%
    
    chatHeightPercent = newHeight;
  };

  const handleDragEnd = () => {
    isDragging = false;
    document.removeEventListener('mousemove', handleDragMove);
    document.removeEventListener('mouseup', handleDragEnd);
    document.removeEventListener('touchmove', handleDragMove);
    document.removeEventListener('touchend', handleDragEnd);
  };

  onMount(async () => {
    await initializeAvatar();
    
    document.addEventListener("visibilitychange", () => {
      if (!head) return;
      document.visibilityState === "visible" ? head.start() : head.stop();
    });
  });

  $: if (selectedModel && head && !isLoading) {
    const config = modelConfigs[selectedModel];
    head.showAvatar({
      url: config.url,
      body: config.body,
      avatarMood: selectedPose
    });
  }

  $: if (selectedPose && head && !isLoading) {
    head.setMood(selectedPose);
  }

  $: if (selectedAction && head && !isLoading) {
    const animationUrl = `/actions/${selectedAction}.fbx`;
    head.playAnimation(animationUrl, null, 10, 0, 0.01);
    selectedAction = "";
  }

  $: if (selectedBackground === "random") {
    backgrounds.random = `bg-[url('${getRandomPicsumUrl()}')] bg-cover bg-center bg-no-repeat`;
  }

  $: if (selectedOllamaModel) {
    ollamaService.setCurrentModel(selectedOllamaModel);
  }

  $: if (systemPrompt) {
    // Update the system message in conversation history when system prompt changes
    conversationHistory = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory.slice(1)
    ];
  }
</script>

<HeadTts bind:this={ttsRef} />
<Toast message={toastMessage} type={toastType} bind:visible={toastVisible} />
<SettingsPanel 
  bind:isOpen={settingsOpen}
  bind:selectedVoice
  bind:selectedBackground
  bind:selectedPose
  bind:selectedModel
  bind:selectedAction
  bind:selectedOllamaModel
  bind:systemPrompt
/>

<div class="h-screen w-full relative flex flex-col overflow-hidden">
  <div class="absolute inset-0 {backgrounds[selectedBackground]}">
    <div class="absolute inset-0 bg-black/40"></div>
  </div>

  <!-- Header -->
  <header class="relative z-30 p-4 flex justify-between items-center">
    <h1 class="text-2xl font-bold text-white/90">Butler.AI</h1>
    <button 
      on:click={() => settingsOpen = true}
      class="p-3 rounded-xl bg-white/10 hover:bg-white/20 transition-all duration-200 text-white text-xl border border-white/20 hover:border-white/40"
    >
      ⚙️
    </button>
  </header>

  <!-- Avatar Container -->
  <div class="relative flex-1 flex items-center justify-center">
    <div id="avatar" class="w-full h-full"></div>
    
    {#if currentSubtitle}
      <div class="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-black/70 backdrop-blur-md px-6 py-3 rounded-xl max-w-[80%] border border-white/20">
        <p class="text-white text-lg text-center">{currentSubtitle}</p>
      </div>
    {/if}
    
    {#if isLoading}
      <div class="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm">
        <div class="text-center bg-black/70 backdrop-blur-md rounded-2xl p-8 border border-white/20">
          <div class="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p class="text-white text-lg">{loadingProgress}</p>
        </div>
      </div>
    {/if}
  </div>

  <!-- Chat Interface -->
  <div class="chat-container fixed bottom-0 left-0 right-0 z-20 transition-all duration-300" style="height: {chatHeightPercent}%;">
    <div class="h-full bg-white/5 backdrop-blur-xl border-t border-white/20 rounded-t-2xl shadow-2xl flex flex-col">
      <!-- Drag Handle -->
      <div 
        class="w-full h-10 flex items-center justify-center cursor-ns-resize hover:bg-white/10 transition-colors rounded-t-2xl select-none touch-none"
        on:mousedown={handleDragStart}
        on:touchstart={handleDragStart}
        role="button"
        tabindex="0"
        style="user-select: none; -webkit-user-select: none;"
      >
        <div class="w-16 h-2 bg-white/60 rounded-full shadow-sm"></div>
      </div>
      
      <!-- Chat Header -->
      <div class="flex items-center justify-between px-4 py-1 border-b border-white/10">
        <h3 class="text-white font-semibold flex items-center gap-3">
          <div class="flex items-center gap-2">
            <span class="w-3 h-3 rounded-full {ollamaOnline ? 'bg-green-500' : 'bg-red-500'} {isThinking ? 'animate-pulse' : ''}"></span>
            <span class="text-sm {ollamaOnline ? 'text-green-300' : 'text-red-300'}">
              {ollamaOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <span class="text-white/60">•</span>
          <span>AI Chat {isThinking ? '(thinking...)' : ''}</span>
        </h3>
        <div class="flex items-center gap-2">
          <button 
            on:click={clearChat}
            class="px-3 py-1.5 text-sm bg-red-500/20 text-red-300 rounded-lg hover:bg-red-500/30 transition-all duration-200 border border-red-500/30"
          >
            Clear
          </button>
        </div>
      </div>

      <!-- Messages -->
      <div class="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
        {#each chatMessages as message}
          <div class="flex {message.role === 'user' ? 'justify-end' : 'justify-start'}">
            <div class="max-w-[80%] px-4 py-3 rounded-xl {message.role === 'user' ? 'bg-blue-600/80 backdrop-blur-sm' : 'bg-white/10 backdrop-blur-sm'} text-white border border-white/20">
              <p class="text-sm leading-relaxed">{message.content}</p>
              <p class="text-xs opacity-70 mt-2">
                {message.timestamp.toLocaleTimeString()}
              </p>
            </div>
          </div>
        {/each}
        
        {#if chatMessages.length === 0}
          <div class="text-center text-white/60 py-8">
            <div class="bg-white/5 backdrop-blur-md rounded-xl p-6 border border-white/10">
              <p class="text-lg mb-2">💬</p>
              <p>Start a conversation with your AI assistant!</p>
              {#if !ollamaOnline}
                <p class="text-sm text-orange-300 mt-2">Ollama offline - speech only mode</p>
              {/if}
            </div>
          </div>
        {/if}
      </div>

      <!-- Input -->
      <div class="flex-shrink-0 p-4 border-t border-white/10 bg-white/5 backdrop-blur-md">
        <div class="flex gap-3">
          <input
            type="text"
            bind:value={textInput}
            on:keypress={handleKeyPress}
            placeholder={ollamaOnline ? "Ask me anything..." : "Type to speak..."}
            disabled={isLoading || isThinking}
            class="flex-1 bg-white/10 text-white placeholder-white/60 px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 backdrop-blur-sm border border-white/20 focus:border-blue-400 transition-all duration-200"
          />
          <button
            on:click={handleChat}
            disabled={isLoading || isThinking || !textInput.trim()}
            class="px-6 py-3 bg-blue-600/80 hover:bg-blue-600 disabled:bg-gray-600/50 disabled:cursor-not-allowed text-white rounded-xl transition-all duration-200 flex items-center gap-2 min-w-[6rem] backdrop-blur-sm border border-blue-500/30 hover:border-blue-400"
          >
            {#if isThinking}
              <span class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              <span class="hidden sm:inline">Thinking</span>
            {:else}
              {#if ollamaOnline}
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path>
                </svg>
                <span class="hidden sm:inline">Send</span>
              {:else}
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m0 0l7-7m-7 7l7 7"></path>
                </svg>
                <span class="hidden sm:inline">Speak</span>
              {/if}
            {/if}
          </button>
        </div>
      </div>
    </div>
  </div>
</div>