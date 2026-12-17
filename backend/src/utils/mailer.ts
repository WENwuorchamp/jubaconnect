import net from 'net';
import tls from 'tls';
import { env } from '../config/env';

interface SendMailInput {
  to: string;
  subject: string;
  text: string;
}

function createLineReader(socket: net.Socket | tls.TLSSocket) {
  let buffer = '';
  const waiters: Array<(line: string) => void> = [];
  const queue: string[] = [];

  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let idx = buffer.indexOf('\r\n');
    while (idx !== -1) {
      const line = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const waiter = waiters.shift();
      if (waiter) waiter(line);
      else queue.push(line);
      idx = buffer.indexOf('\r\n');
    }
  });

  async function readResponse(): Promise<string> {
    const lines: string[] = [];
    while (true) {
      const line =
        queue.length > 0
          ? queue.shift()!
          : await new Promise<string>((resolve) => waiters.push(resolve));
      lines.push(line);
      // Multi-line SMTP responses have a hyphen after the 3-digit status code (e.g., 250-...)
      if (/^\d{3} /.test(line)) {
        return lines.join('\n');
      }
    }
  }

  return { readResponse };
}

/**
 * Zero-dependency STARTTLS SMTP sender tested with Gmail (smtp.gmail.com:587).
 * Falls back cleanly to console log when SMTP_HOST/SMTP_USER/SMTP_PASS are unconfigured.
 */
export async function sendEmail(input: SendMailInput): Promise<{ sent: boolean; mode: 'smtp' | 'console' }> {
  const host = env.SMTP_HOST?.trim();
  const user = env.SMTP_USER?.trim();
  const pass = env.SMTP_PASS?.replace(/\s+/g, '').trim();

  if (env.NODE_ENV === 'test' || !host || !user || !pass) {
    if (env.NODE_ENV !== 'test') {
      console.info(`[JubaConnect Email Fallback] To: ${input.to} | Subject: ${input.subject}\n${input.text}`);
    }
    return { sent: false, mode: 'console' };
  }

  try {
    const plainSocket = await new Promise<net.Socket>((resolve, reject) => {
      const sock = net.createConnection({ host, port: env.SMTP_PORT }, () => resolve(sock));
      sock.setTimeout(10000, () => sock.destroy(new Error('SMTP connection timeout')));
      sock.once('error', reject);
    });

    let reader = createLineReader(plainSocket);
    let resp = await reader.readResponse();
    if (!resp.startsWith('220')) throw new Error(`SMTP greeting failed: ${resp}`);

    plainSocket.write('EHLO jubaconnect.local\r\n');
    resp = await reader.readResponse();
    if (!resp.startsWith('250')) throw new Error(`EHLO failed: ${resp}`);

    plainSocket.write('STARTTLS\r\n');
    resp = await reader.readResponse();
    if (!resp.startsWith('220')) throw new Error(`STARTTLS failed: ${resp}`);

    const tlsSocket = await new Promise<tls.TLSSocket>((resolve, reject) => {
      const secured = tls.connect({ socket: plainSocket, servername: host }, () => resolve(secured));
      secured.once('error', reject);
    });

    reader = createLineReader(tlsSocket);

    const sendCmd = async (cmd: string, expectedPrefix: string) => {
      tlsSocket.write(`${cmd}\r\n`);
      const out = await reader.readResponse();
      if (!out.startsWith(expectedPrefix)) {
        throw new Error(`SMTP error on command (${expectedPrefix} expected): ${out}`);
      }
      return out;
    };

    await sendCmd('EHLO jubaconnect.local', '250');
    await sendCmd('AUTH LOGIN', '334');
    await sendCmd(Buffer.from(user).toString('base64'), '334');
    await sendCmd(Buffer.from(pass).toString('base64'), '235');

    const fromAddressMatch = env.EMAIL_FROM.match(/<([^>]+)>/);
    const fromAddr = fromAddressMatch ? fromAddressMatch[1] : user;

    await sendCmd(`MAIL FROM:<${fromAddr}>`, '250');
    await sendCmd(`RCPT TO:<${input.to}>`, '250');
    await sendCmd('DATA', '354');

    const body = [
      `From: ${env.EMAIL_FROM}`,
      `To: ${input.to}`,
      `Subject: ${input.subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      '',
      input.text.replace(/\r?\n/g, '\r\n'),
      '.',
    ].join('\r\n');

    await sendCmd(body, '250');
    tlsSocket.write('QUIT\r\n');
    tlsSocket.end();

    return { sent: true, mode: 'smtp' };
  } catch (error) {
    console.error('[JubaConnect SMTP Error] Falling back to console log:', error);
    console.info(`[JubaConnect Email Fallback] To: ${input.to} | Subject: ${input.subject}\n${input.text}`);
    return { sent: false, mode: 'console' };
  }
}
