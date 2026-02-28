// Prompt 94: Swagger Documentation Configuration
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Pharmacy Management System API',
      version: '1.0.0',
      description: 'Comprehensive pharmacy management system with AI-powered conversational ordering, prescription management, and inventory tracking',
      contact: {
        name: 'API Support',
        email: 'support@pharmacy.com'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      {
        url: 'http://localhost:5000',
        description: 'Development server'
      },
      {
        url: 'https://api.pharmacy.com',
        description: 'Production server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter your JWT token'
        }
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            _id: { type: 'string', example: '507f1f77bcf86cd799439011' },
            name: { type: 'string', example: 'John Doe' },
            email: { type: 'string', example: 'john@example.com' },
            phone: { type: 'string', example: '9876543210' },
            role: { type: 'string', enum: ['user', 'pharmacist', 'admin'], example: 'user' },
            isActive: { type: 'boolean', example: true },
            isVerified: { type: 'boolean', example: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' }
          }
        },
        Medicine: {
          type: 'object',
          properties: {
            _id: { type: 'string', example: '507f1f77bcf86cd799439011' },
            name: { type: 'string', example: 'Paracetamol' },
            genericName: { type: 'string', example: 'Acetaminophen' },
            dosage: { type: 'string', example: '500mg' },
            form: { type: 'string', enum: ['tablet', 'capsule', 'syrup', 'injection', 'cream', 'drops'], example: 'tablet' },
            stock: { type: 'number', example: 100 },
            price: { type: 'number', example: 50 },
            requiresPrescription: { type: 'boolean', example: false },
            category: { type: 'string', example: 'pain-relief' },
            manufacturer: { type: 'string', example: 'PharmaCorp' },
            isActive: { type: 'boolean', example: true }
          }
        },
        Order: {
          type: 'object',
          properties: {
            _id: { type: 'string', example: '507f1f77bcf86cd799439011' },
            user: { type: 'string', example: '507f1f77bcf86cd799439011' },
            medicines: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  medicine: { type: 'string', example: '507f1f77bcf86cd799439011' },
                  quantity: { type: 'number', example: 10 },
                  price: { type: 'number', example: 50 },
                  subtotal: { type: 'number', example: 500 }
                }
              }
            },
            totalAmount: { type: 'number', example: 500 },
            status: { type: 'string', enum: ['pending', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled'], example: 'pending' },
            paymentStatus: { type: 'string', enum: ['pending', 'completed', 'failed', 'refunded'], example: 'pending' }
          }
        },
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'object',
              properties: {
                message: { type: 'string', example: 'Error message' },
                code: { type: 'string', example: 'ERROR_CODE' },
                details: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      field: { type: 'string', example: 'email' },
                      message: { type: 'string', example: 'Invalid email format' }
                    }
                  }
                }
              }
            }
          }
        }
      }
    },
    tags: [
      { name: 'Authentication', description: 'User authentication endpoints' },
      { name: 'Users', description: 'User profile management' },
      { name: 'Medicines', description: 'Medicine catalog and search' },
      { name: 'Orders', description: 'Order management' },
      { name: 'Prescriptions', description: 'Prescription upload and management' },
      { name: 'Payments', description: 'Payment processing' },
      { name: 'Chat', description: 'AI-powered conversational ordering' },
      { name: 'Pharmacist', description: 'Pharmacist dashboard endpoints' },
      { name: 'Admin', description: 'Admin dashboard endpoints' },
      { name: 'Health', description: 'System health checks' }
    ]
  },
  apis: ['./src/routes/*.js', './src/models/*.js'] // Path to API docs
};

const swaggerSpec = swaggerJsdoc(options);

const setupSwagger = (app) => {
  // Swagger UI
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    explorer: true,
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'Pharmacy API Documentation'
  }));

  // OpenAPI JSON
  app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });

  console.log('📚 Swagger documentation available at /api-docs');
};

module.exports = { setupSwagger, swaggerSpec };
