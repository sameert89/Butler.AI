<script lang="ts">
  import { HeadTTS } from "$lib/modules/head-tts/headtts.mjs";
  import type TtsVoices from "$lib/enums/tts-voices";

  let headtts: HeadTTS | null = null;
  let isInitialized = false;

  export const initialize = async (audioContext: AudioContext, voices: TtsVoices[]) => {
    if (isInitialized) return;
    
    headtts = new HeadTTS({
      endpoints: ["wasm"],
      languages: ["en-us"],
      voices: voices,
      audioCtx: audioContext
    });
    
    await headtts.connect();
    isInitialized = true;
  };

  export const setMessageHandler = (handler: (message: any) => void) => {
    if (!headtts) throw new Error("TTS not initialized");
    headtts.onmessage = handler;
  };

  export const synthesize = (text: string, voice: TtsVoices) => {
    if (!headtts) throw new Error("TTS not initialized");
    headtts.synthesize({ input: text });
  };

  export const synthesizeComplete = async (text: string, voice: TtsVoices): Promise<any[]> => {
    if (!headtts) throw new Error("TTS not initialized");
    
    try {
      const messages = await headtts.synthesize({ input: text });
      // Filter to only return audio messages, sorted by their sequence
      return messages.filter((msg: any) => msg.type === "audio");
    } catch (error) {
      console.error("TTS synthesis error:", error);
      throw error;
    }
  };

  export const isReady = () => isInitialized;
</script>
