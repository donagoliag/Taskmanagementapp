// openapi.js
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'API Gestion de Tâches',
      version: '1.0.0',
      description: 'Documentation Swagger pour l’API basée sur ontologie RDF',
    },
    servers: [
      { url: 'http://localhost:4000', description: 'Local server' }
    ],
  },
  apis: ['./index.js'], // fichiers où tu mets les annotations Swagger
};

const specs = swaggerJsdoc(options);

// ⚠️ Exporter correctement en ESM
export { swaggerUi, specs };
