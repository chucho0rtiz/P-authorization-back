import { setupExpressServer } from './adapters/express.adapter';
import { handler } from './adapters/lambda.adapter';

let server: any = null;

function startLocalServer() {
  server = setupExpressServer();
  return server;
}

// Si se ejecuta directamente (node src/index.js), iniciar servidor local
if (require.main === module) {
  try {
    startLocalServer();
    console.log('Servidor local de autorización iniciado');
    console.log(' - Presiona Ctrl+C para detenerlo \n');
  } catch (err) {
    console.error('Fallo al iniciar servidor local:', err);
    process.exit(1);
  }
}

// handler nombrado porque serverless.yml usa dist/index.handler
export { handler };