import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ResponseLoggerInterceptor } from './common/interceptors/response-logger.interceptor';
import { SuccessResponseInterceptor } from './common/interceptors/success-response.interceptor';
import { DataSource } from 'typeorm';
import { PostgresIoAdapter } from './realtime/postgres-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  // PM2 reload closes Socket.IO and the PostgreSQL LISTEN connection with the API.
  app.enableShutdownHooks();
  app.useWebSocketAdapter(new PostgresIoAdapter(app, app.get(DataSource)));
  const studentLmsOrigins = [
    'https://di-ichi-student-lms.vercel.app',
    'https://fe.student.di-ichi.edu.vn',
    'https://fe.teacher.di-ichi.edu.vn',
    'http://localhost:5172',
    'http://localhost:5171'
  ];
  const configuredOrigins =
    process.env.CORS_ORIGIN?.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean) ?? [];
  app.enableCors({
    exposedHeaders: ['Content-Disposition'],
    origin: configuredOrigins.length
      ? [...new Set([...configuredOrigins, ...studentLmsOrigins])]
      : true,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalInterceptors(
    new ResponseLoggerInterceptor(),
    new SuccessResponseInterceptor(),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Di-Ichi CRM API')
    .setDescription('API quản trị Di-Ichi CRM')
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'access-token',
    )
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('swagger', app, document);

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
