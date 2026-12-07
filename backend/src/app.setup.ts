import { INestApplication, ValidationPipe } from '@nestjs/common';
import { MongooseExceptionFilter } from './mongoose-exception.filter';

export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('api');
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new MongooseExceptionFilter());
  return app;
}
