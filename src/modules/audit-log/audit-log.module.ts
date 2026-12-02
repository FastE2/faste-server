import {
  Controller,
  ForbiddenException,
  Get,
  Module,
  Query,
} from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import { PaginationQuerySchema } from 'src/common/schemas/request.schema';
import { ActiveRolePermissions } from 'src/common/decorators/active-role-permissions.decorator';
import { ROLE_NAME } from 'src/common/constants/role-base.constant';
import { PrismaService } from 'src/prisma/prisma.service';
import { z } from 'zod';

const AuditLogQuerySchema = PaginationQuerySchema.extend({
  entity: z.string().optional(),
});

class AuditLogQueryDTO extends createZodDto(AuditLogQuerySchema) {}

@Controller('audit-logs')
export class AuditLogController {
  constructor(private readonly prismaService: PrismaService) {}

  @Get()
  async list(
    @Query() query: AuditLogQueryDTO,
    @ActiveRolePermissions('name') roleName: string,
  ) {
    if (roleName !== ROLE_NAME.ADMIN) {
      throw new ForbiddenException();
    }

    const skip = (query.page - 1) * query.limit;
    const where = query.entity
      ? { entity: { contains: query.entity, mode: 'insensitive' as const } }
      : {};

    const [data, totalItem] = await Promise.all([
      this.prismaService.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prismaService.auditLog.count({ where }),
    ]);

    return {
      data,
      totalItem,
      page: query.page,
      limmit: query.limit,
      totalPage: Math.ceil(totalItem / query.limit),
    };
  }
}

@Module({
  controllers: [AuditLogController],
})
export class AuditLogModule {}
