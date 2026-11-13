import {
  HTTP_GLOBAL_PROVIDERS,
  configureHttpApplication,
} from '../src/common/http-pipeline';
import { BranchTransactionService } from '../src/common/branch-scope/branch-transaction.service';
import { DataSource } from 'typeorm';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        ...HTTP_GLOBAL_PROVIDERS,
        { provide: DataSource, useValue: {} },
        { provide: BranchTransactionService, useValue: {} },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureHttpApplication(app);
    await app.init();
  });

  it('/ (GET)', () =>
    request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect({ success: true, message: 'Thành công', data: 'Hello World!' }));

  afterAll(async () => {
    await app.close();
  });
});
