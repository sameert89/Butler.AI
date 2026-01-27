export interface OllamaMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface OllamaResponse {
  model: string;
  created_at: string;
  message: {
    role: string;
    content: string;
  };
  done: boolean;
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  prompt_eval_duration?: number;
  eval_count?: number;
  eval_duration?: number;
}

export interface OllamaModel {
  name: string;
  size: number;
  digest: string;
  modified_at: string;
}

const resolveBaseUrl = () => {
  // Browser: use public env first, otherwise target same host on port 11434
  if (typeof window !== 'undefined') {
    return (
      import.meta.env.PUBLIC_OLLAMA_URL ||
      `http://${window.location.hostname}:11434`
    );
  }

  // Server/SSR: prefer explicit container URL, then any public env, then service name
  if (typeof process !== 'undefined' && process.env?.OLLAMA_BASE_URL) {
    return process.env.OLLAMA_BASE_URL;
  }

  return import.meta.env.PUBLIC_OLLAMA_URL || 'http://ollama:11434';
};

export class OllamaService {
  private defaultModel = 'llama3.2:3b';
  private availableModels: OllamaModel[] = [];
  private currentModel = this.defaultModel;

  async chat(messages: OllamaMessage[], model?: string): Promise<string> {
    const baseUrl = resolveBaseUrl();
    try {
      const controller = new AbortController();
      
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: model || this.currentModel,
          messages,
          stream: false,
          options: {
            num_predict: 512,
            temperature: 0.7,
            top_p: 0.9,
            top_k: 40,
            num_gpu: 40
          }
        })
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`Ollama API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const data: OllamaResponse = await response.json();
      if (!data.message || !data.message.content) {
        throw new Error('Invalid response format from Ollama API');
      }
      
      return data.message.content;
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Request timed out - model may be loading or response is taking too long');
      }
      console.error('Ollama chat error:', error);
      throw error;
    }
  }

  async listModels(): Promise<OllamaModel[]> {
    const baseUrl = resolveBaseUrl();
    try {
      const response = await fetch(`${baseUrl}/api/tags`);
      if (!response.ok) {
        throw new Error(`Failed to fetch models: ${response.statusText}`);
      }
      
      const data = await response.json();
      this.availableModels = data.models || [];
      return this.availableModels;
    } catch (error) {
      console.error('Failed to list models:', error);
      this.availableModels = [];
      return [];
    }
  }

  getAvailableModels(): OllamaModel[] {
    return this.availableModels;
  }

  getModelNames(): string[] {
    return this.availableModels.map(model => model.name);
  }

  getCurrentModel(): string {
    return this.currentModel;
  }

  setCurrentModel(modelName: string): void {
    this.currentModel = modelName;
  }

  async checkConnection(): Promise<boolean> {
    const baseUrl = resolveBaseUrl();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(`${baseUrl}/api/tags`, {
        method: 'GET',
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      return response.ok;
    } catch (error) {
      console.log('Ollama connection check failed:', error.message);
      return false;
    }
  }
}

export const ollamaService = new OllamaService();