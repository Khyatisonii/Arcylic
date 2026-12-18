import { Injectable } from '@angular/core';
import { feedbackAccessKey } from '../../feedback.config';

export type Delivery = 'sent' | 'http' | 'rejected' | 'network' | 'timeout';

@Injectable({providedIn: 'root'})
export class FeedbackService {
  async send(name: string, message: string): Promise<Delivery> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {'Content-Type':'application/json', Accept:'application/json'},
        signal: controller.signal,
        body: JSON.stringify({
          access_key: feedbackAccessKey,
          subject: 'New Acrylic Beta Feedback',
          from_name: 'Acrylic Beta Feedback',
          name: name.trim(),
          message: message.trim(),
          app: 'Acrylic',
          source: 'Header Feedback'
        })
      });
      if (!response.ok) return 'http';
      const data = await response.json();
      return data?.success === true ? 'sent' : 'rejected';
    } catch (error) {
      if (controller.signal.aborted) return 'timeout';
      return error instanceof SyntaxError ? 'rejected' : 'network';
    } finally {
      clearTimeout(timer);
    }
  }
}
