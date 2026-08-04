import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { ClassRoomController } from './class-room.controller';
import { ClassRoomEntity } from './class-room.entity';
import { ClassRoomService } from './class-room.service';

@Module({
  imports: [TypeOrmModule.forFeature([ClassRoomEntity]), CrmModule],
  controllers: [ClassRoomController],
  providers: [ClassRoomService],
  exports: [ClassRoomService],
})
export class ClassRoomModule {}
