import { Injectable } from '@angular/core';
import { ToppsCard, ToppsCollection } from './topps-collection.model';

@Injectable({ providedIn: 'root' })
export class ToppsCatalogService {
  private sessionId = '';
  private tools: Array<Record<string, any>> = [];
  private initPromise: Promise<void> | null = null;

  async searchCards(collection: ToppsCollection, query = ''): Promise<ToppsCard[]> {
    await this.initialize();
    const searchTool = this.findTool([/search.*checklist/i, /checklist.*search/i]);
    const cardsTool = this.findTool([/list.*cards/i, /cards.*list/i, /search.*cards/i, /cards.*search/i]);
    if (!searchTool || !cardsTool) throw new Error('El proveedor no ofrece herramientas compatibles para consultar esta colección.');
    const sport = collection.category === 'football' ? 'soccer' : collection.category;
    const searchArgs = this.buildArgs(searchTool, { query: collection.name, setName: collection.name, sport, year: collection.year, limit: 10 });
    const found = this.unwrap(await this.request('tools/call', { name: searchTool['name'], arguments: searchArgs }, 3));
    const sets = this.findArray(found);
    const set = sets.find(item => String(item['name'] ?? item['title'] ?? item['set_name'] ?? '').toLowerCase().includes(collection.name.toLowerCase().replace(/^topps\s*/i, ''))) ?? sets[0] ?? found;
    const setId = String(set['id'] ?? set['set_id'] ?? set['checklist_id'] ?? set['slug'] ?? set['name'] ?? collection.name);
    const cardArgs = this.buildArgs(cardsTool, { query, setId, setName: collection.name, sport, year: collection.year, limit: 60 });
    const result = this.unwrap(await this.request('tools/call', { name: cardsTool['name'], arguments: cardArgs }, 4));
    return this.findArray(result).map(raw => ({
      id: String(raw['id'] ?? raw['card_id'] ?? raw['number'] ?? ''),
      name: String(raw['player'] ?? raw['character'] ?? raw['name'] ?? raw['subject'] ?? 'Carta Topps'),
      number: String(raw['number'] ?? raw['card_number'] ?? raw['cardNo'] ?? ''),
      team: String(raw['team'] ?? ''),
      subset: String(raw['subset'] ?? raw['insert'] ?? ''),
      image: String(raw['image_url'] ?? raw['imageUrl'] ?? raw['image'] ?? raw['front_image'] ?? ''),
      variant: String(raw['parallel'] ?? raw['variant'] ?? 'Normal'),
      serialNumber: String(raw['serial_number'] ?? raw['serial'] ?? ''),
      raw,
    })).filter(card => !query || [card.name, card.number, card.team, card.subset].join(' ').toLowerCase().includes(query.toLowerCase())).slice(0, 60);
  }

  private async fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 15_000): Promise<Response> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try { return await fetch(url, { ...init, signal: controller.signal }); }
    finally { window.clearTimeout(timer); }
  }

  private async initialize(): Promise<void> {
    if (this.tools.length) return;
    if (!this.initPromise) {
      this.initPromise = (async () => {
        await this.request('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'CARDWISE', version: '1.0.0' } }, 1);
        await this.request('notifications/initialized', {}, 2).catch(() => undefined);
        const result = await this.request('tools/list', {}, 3);
        this.tools = Array.isArray(result['tools']) ? result['tools'] : [];
        if (!this.tools.length) throw new Error('El proveedor no ha anunciado herramientas de consulta.');
      })();
    }
    try { await this.initPromise; }
    catch (error) { this.initPromise = null; throw error; }
  }

  private async request(method: string, params: Record<string, unknown>, id: number): Promise<Record<string, any>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': '2025-03-26',
    };
    if (this.sessionId) headers['Mcp-Session-Id'] = this.sessionId;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch('https://www.cardboardchecklist.com/api/mcp', {
        method: 'POST', headers,
        body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
        signal: controller.signal,
      });
      this.sessionId = response.headers.get('Mcp-Session-Id') ?? this.sessionId;
      const raw = await response.text();
      if (!response.ok) throw new Error(`El catálogo Topps ha respondido HTTP ${response.status}.`);
      const payload = this.parsePayload(raw);
      if (payload['error']) throw new Error(String(payload['error']['message'] ?? 'Error del catálogo Topps.'));
      return (payload['result'] ?? payload) as Record<string, any>;
    } catch (error) {
      if (controller.signal.aborted) throw new Error('La consulta al catálogo Topps ha tardado demasiado. Inténtalo de nuevo.');
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  private parsePayload(raw: string): Record<string, any> {
    try { return JSON.parse(raw) as Record<string, any>; } catch { /* MCP may return SSE text. */ }
    for (const line of raw.split('\n')) {
      if (!line.trim().startsWith('data:')) continue;
      try { return JSON.parse(line.replace(/^data:\s*/, '')) as Record<string, any>; } catch { /* Try next event. */ }
    }
    throw new Error('El proveedor ha devuelto una respuesta que no se puede interpretar.');
  }

  private unwrap(value: Record<string, any>): Record<string, any> {
    const structured = value['structuredContent'];
    if (structured && typeof structured === 'object' && !Array.isArray(structured)) return structured as Record<string, any>;
    if (Array.isArray(value['content'])) {
      for (const item of value['content']) {
        if (typeof item?.['text'] !== 'string') continue;
        try { return JSON.parse(item['text']) as Record<string, any>; } catch { /* Continue. */ }
      }
    }
    return value;
  }

  private findArray(value: unknown, depth = 0): Array<Record<string, any>> {
    if (depth > 5 || value === null || typeof value !== 'object') return [];
    if (Array.isArray(value)) {
      if (value.length && value.every(item => item && typeof item === 'object')) return value as Array<Record<string, any>>;
      for (const item of value) { const found = this.findArray(item, depth + 1); if (found.length) return found; }
      return [];
    }
    const record = value as Record<string, unknown>;
    for (const key of ['cards', 'checklist', 'items', 'results', 'data', 'sets']) {
      const found = this.findArray(record[key], depth + 1);
      if (found.length) return found;
    }
    for (const nested of Object.values(record)) {
      const found = this.findArray(nested, depth + 1);
      if (found.length) return found;
    }
    return [];
  }

  private findTool(patterns: RegExp[]): Record<string, any> | undefined {
    return this.tools.find(tool => patterns.some(pattern => pattern.test(String(tool['name'] ?? '') + ' ' + String(tool['description'] ?? ''))));
  }

  private buildArgs(tool: Record<string, any>, values: Record<string, unknown>): Record<string, unknown> {
    const schema = tool['inputSchema'] ?? {};
    const properties = schema['properties'] ?? {};
    const args: Record<string, unknown> = {};
    for (const [key, meta] of Object.entries(properties) as Array<[string, Record<string, any>]>) {
      const normalized = key.toLowerCase();
      if (/query|search|term|keyword/.test(normalized)) args[key] = values['query'] || values['setName'] || '';
      else if (/checklist|set.?id|release.?id|slug/.test(normalized)) args[key] = values['setId'] || values['setName'] || '';
      else if (/set.?name/.test(normalized)) args[key] = values['setName'] || '';
      else if (/sport|category/.test(normalized)) args[key] = values['sport'] || '';
      else if (/year|season/.test(normalized)) args[key] = values['year'] || '';
      else if (/limit|per.?page|count/.test(normalized)) args[key] = values['limit'] || 60;
      else if (/offset|page/.test(normalized)) args[key] = 0;
      else if (meta['enum']?.length) args[key] = meta['enum'][0];
      else if ((schema['required'] ?? []).includes(key)) {
        if (meta['type'] === 'boolean') args[key] = false;
        else if (meta['type'] === 'number' || meta['type'] === 'integer') args[key] = 1;
        else if (meta['type'] === 'array') args[key] = [];
        else args[key] = '';
      }
    }
    return args;
  }
}
