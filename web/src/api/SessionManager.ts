import { createClient } from './http';
import { apiUrl } from './constants';

export default class SessionManager {
  private client = createClient({ baseURL: `${apiUrl}/auth` });

  // the session token goes in a header, never the URL, so it stays out of access logs
  public async verifySession(sessionToken: string) {
    const response = await this.client.post<{ valid: boolean }>('/verify', null, {
      headers: { 'wealth-session-token': sessionToken },
    });
    return response.data.valid;
  }
}
