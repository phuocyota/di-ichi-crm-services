import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { PositionController } from './position.controller';
import { PositionEntity } from './position.entity';
import { PositionService } from './position.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([PositionEntity]),
    ResourceOperationsModule,
  ],
  controllers: [PositionController],
  providers: [PositionService],
  exports: [PositionService],
})
export class PositionModule {}
