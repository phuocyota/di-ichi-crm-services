import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { RolePermissionController } from './role-permission.controller';
import { RolePermissionEntity } from './role-permission.entity';
import { RolePermissionService } from './role-permission.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([RolePermissionEntity]),
    ResourceOperationsModule,
  ],
  controllers: [RolePermissionController],
  providers: [RolePermissionService],
  exports: [RolePermissionService],
})
export class RolePermissionModule {}
