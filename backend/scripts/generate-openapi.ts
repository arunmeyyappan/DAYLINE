import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../app';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function generateOpenApiSpec() {
  const app = createApp();
  const routes: Record<string, any> = {};

  app._router.stack.forEach((layer: any) => {
    if (layer.route) {
      const routePath = layer.route.path;
      const methods = Object.keys(layer.route.methods).filter(m => layer.route.methods[m]);

      methods.forEach((method) => {
        const fullPath = routePath.startsWith('/api') ? routePath : `/api${routePath}`;
        const key = `${method.toUpperCase()} ${fullPath}`;

        routes[key] = {
          method: method.toUpperCase(),
          path: fullPath,
          summary: layer.route.stack[0]?.handle?.name || '',
        };
      });
    } else if (layer.name === 'router' && layer.handle.stack) {
      // Handle nested routers
      layer.handle.stack.forEach((subLayer: any) => {
        if (subLayer.route) {
          const routePath = subLayer.route.path;
          const methods = Object.keys(subLayer.route.methods).filter(m => subLayer.route.methods[m]);
          const basePath = layer.regexp.source
            .replace('^\\/api', '')
            .replace('\\/?(?=\\/|$)', '')
            .replace(/\\\//g, '/')
            .replace(/\\(\\?/g, '(');

          methods.forEach((method) => {
            const fullPath = `/api${basePath}${routePath}`;
            const key = `${method.toUpperCase()} ${fullPath}`;

            routes[key] = {
              method: method.toUpperCase(),
              path: fullPath,
              summary: subLayer.route.stack[0]?.handle?.name || '',
            };
          });
        }
      });
    }
  });

  const spec = {
    openapi: '3.0.3',
    info: {
      title: 'DAYLINE API',
      version: '1.0.0',
      description: 'DAYLINE personal productivity API',
    },
    servers: [
      {
        url: 'http://localhost:4000',
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'dayline_token',
        },
        csrfToken: {
          type: 'apiKey',
          in: 'header',
          name: 'X-CSRF-Token',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
                details: { type: 'array', items: { type: 'object' } },
              },
            },
          },
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            timezone: { type: 'string' },
            emailVerified: { type: 'boolean' },
            hasPassword: { type: 'boolean' },
            hasGoogle: { type: 'boolean' },
            avatarUrl: { type: 'string', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Settings: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            theme: { type: 'string', enum: ['light', 'dark', 'system', 'sunrise', 'ocean', 'midnight'] },
            accentColor: { type: 'string' },
            accessibility: {
              type: 'object',
              properties: {
                reducedMotion: { type: 'boolean' },
                highContrast: { type: 'boolean' },
                fontScale: { type: 'string', enum: ['sm', 'md', 'lg'] },
              },
            },
            timezoneAutoSync: { type: 'boolean' },
            weekStartsOn: { type: 'integer', enum: [0, 1] },
            timeFormat: { type: 'string', enum: ['12h', '24h'] },
            focus: {
              type: 'object',
              properties: {
                focusMinutes: { type: 'integer' },
                shortBreakMinutes: { type: 'integer' },
                longBreakMinutes: { type: 'integer' },
                longBreakInterval: { type: 'integer' },
                autoStartBreaks: { type: 'boolean' },
                idleDetection: { type: 'boolean' },
              },
            },
            dailyFocusGoalMinutes: { type: 'integer' },
            weeklyFocusGoalMinutes: { type: 'integer' },
            notifications: {
              type: 'object',
              properties: {
                taskReminders: { type: 'boolean' },
                eventReminders: { type: 'boolean' },
                focusReminders: { type: 'boolean' },
                browserNotifications: { type: 'boolean' },
              },
            },
            dashboardWidgets: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  visible: { type: 'boolean' },
                  order: { type: 'integer' },
                  size: { type: 'string', enum: ['small', 'medium', 'large', 'full'] },
                },
              },
            },
            onboardingCompleted: { type: 'boolean' },
          },
        },
        Task: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            projectId: { type: 'string', nullable: true },
            title: { type: 'string' },
            description: { type: 'string' },
            dueDate: { type: 'string', nullable: true },
            dueTime: { type: 'string', nullable: true },
            priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
            category: { type: 'string' },
            priorityRank: { type: 'integer' },
            tags: { type: 'array', items: { type: 'string' } },
            estimateMinutes: { type: 'integer', nullable: true },
            order: { type: 'integer' },
            stage: { type: 'string', enum: ['todo', 'doing', 'done'] },
            dependsOn: { type: 'array', items: { type: 'string' } },
            reminderAt: { type: 'string', format: 'date-time', nullable: true },
            recurrence: { type: 'string', enum: ['none', 'daily', 'weekdays', 'weekly', 'monthly'] },
            status: { type: 'string', enum: ['pending', 'completed'] },
            completedAt: { type: 'string', format: 'date-time', nullable: true },
            completedOn: { type: 'string', nullable: true },
            subtasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  title: { type: 'string' },
                  completed: { type: 'boolean' },
                },
              },
            },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Project: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            name: { type: 'string' },
            color: { type: 'string' },
            archived: { type: 'boolean' },
            pendingCount: { type: 'integer' },
            completedCount: { type: 'integer' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        CalendarEvent: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            date: { type: 'string' },
            endDate: { type: 'string', nullable: true },
            startTime: { type: 'string' },
            endTime: { type: 'string' },
            allDay: { type: 'boolean' },
            location: { type: 'string' },
            category: { type: 'string' },
            reminderMinutes: { type: 'integer', nullable: true },
            recurrence: { type: 'string', enum: ['none', 'daily', 'weekdays', 'weekly', 'monthly'] },
            recurrenceEndDate: { type: 'string', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        FocusSession: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            taskId: { type: 'string', nullable: true },
            type: { type: 'string', enum: ['focus', 'short_break', 'long_break'] },
            plannedMinutes: { type: 'integer' },
            startedAt: { type: 'string', format: 'date-time' },
            endedAt: { type: 'string', format: 'date-time', nullable: true },
            pausedAt: { type: 'string', format: 'date-time', nullable: true },
            totalPausedMs: { type: 'integer' },
            durationMinutes: { type: 'integer' },
            status: { type: 'string', enum: ['running', 'paused', 'completed', 'cancelled'] },
            date: { type: 'string' },
            note: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    paths: {},
    security: [{ cookieAuth: [], csrfToken: [] }],
  };

  // Convert routes to OpenAPI paths
  Object.entries(routes).forEach(([key, route]) => {
    if (!spec.paths[route.path]) {
      spec.paths[route.path] = {};
    }
    spec.paths[route.path][route.method.toLowerCase()] = {
      summary: route.summary || key,
      tags: [route.path.split('/')[2] || 'default'],
      responses: {
        '200': {
          description: 'Success',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  success: { type: 'boolean', example: true },
                  data: { type: 'object' },
                },
              },
            },
          },
        },
        '400': { $ref: '#/components/responses/BadRequest' },
        '401': { $ref: '#/components/responses/Unauthorized' },
        '403': { $ref: '#/components/responses/Forbidden' },
        '404': { $ref: '#/components/responses/NotFound' },
        '422': { $ref: '#/components/responses/UnprocessableEntity' },
      },
    });
  });

  // Add common responses
  spec.components.responses = {
    BadRequest: {
      description: 'Bad Request',
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/Error' },
        },
      },
    },
    Unauthorized: {
      description: 'Unauthorized',
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/Error' },
        },
      },
    },
    Forbidden: {
      description: 'Forbidden',
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/Error' },
        },
      },
    },
    NotFound: {
      description: 'Not Found',
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/Error' },
        },
      },
    },
    UnprocessableEntity: {
      description: 'Validation Error',
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/Error' },
        },
      },
    },
  };

  return spec;
}

const spec = generateOpenApiSpec();
const outputPath = path.resolve(__dirname, '../../openapi.json');
fs.writeFileSync(outputPath, JSON.stringify(spec, null, 2));
console.log(`OpenAPI spec written to ${outputPath}`);