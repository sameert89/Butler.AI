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

export class OllamaService {
  private baseUrl = 'http://localhost:11434';
  private defaultModel = 'llama3.2:3b';
  private availableModels: OllamaModel[] = [];
  private currentModel = this.defaultModel;

  async chat(messages: OllamaMessage[], model?: string): Promise<string> {
    try {
      const controller = new AbortController();
      
      const response = await fetch(`${this.baseUrl}/api/chat`, {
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
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`);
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
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(`${this.baseUrl}/api/tags`, {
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