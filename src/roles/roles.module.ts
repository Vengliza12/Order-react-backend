import { Module } from '@nestjs/common';
import { RolesService } from './roles.service.js';
import { RolesController } from './roles.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Role } from './entities/role.entity.js';
import { UsersModule } from '../users/users.module.js';
import { Permission } from '../permissions/entities/permission.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Role, Permission]), UsersModule],
  controllers: [RolesController],
  providers: [RolesService],
  exports: [RolesService],
})
export class RolesModule {}
