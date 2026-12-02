import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ActiveUser } from 'src/common/decorators/active-user.decorator';
import { ActiveRolePermissions } from 'src/common/decorators/active-role-permissions.decorator';
import { ROLE_NAME } from 'src/common/constants/role-base.constant';
import { GetParamsDTO } from 'src/common/dtos/request.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  NotificationQueryDTO,
  SendNotificationBodyDTO,
} from './notification.dto';

@Controller('notifications')
export class NotificationController {
  constructor(private readonly prismaService: PrismaService) {}

  @Get()
  async list(
    @Query() query: NotificationQueryDTO,
    @ActiveUser('userId') userId: number,
    @ActiveRolePermissions('name') roleName: string,
  ) {
    const skip = (query.page - 1) * query.limit;
    const where = query.all && roleName === ROLE_NAME.ADMIN ? {} : { userId };

    const [data, totalItem] = await Promise.all([
      this.prismaService.notification.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prismaService.notification.count({ where }),
    ]);

    return {
      data,
      totalItem,
      page: query.page,
      limmit: query.limit,
      totalPage: Math.ceil(totalItem / query.limit),
    };
  }

  @Post('send')
  async send(
    @Body() body: SendNotificationBodyDTO,
    @ActiveRolePermissions('name') roleName: string,
  ) {
    if (roleName !== ROLE_NAME.ADMIN) {
      throw new ForbiddenException();
    }

    if (body.userId) {
      const created = await this.prismaService.notification.create({
        data: {
          userId: body.userId,
          type: body.type,
          title: body.title,
          content: body.content,
          link: body.link,
        },
      });
      return { count: 1, notification: created };
    }

    const users = await this.prismaService.user.findMany({
      where: { deletedAt: null },
      select: { id: true },
    });

    if (users.length === 0) {
      return { count: 0 };
    }

    const result = await this.prismaService.notification.createMany({
      data: users.map((u) => ({
        userId: u.id,
        type: body.type,
        title: body.title,
        content: body.content,
        link: body.link,
      })),
    });

    return { count: result.count };
  }

  @Patch('/:id/read')
  async markRead(
    @Param() params: GetParamsDTO,
    @ActiveUser('userId') userId: number,
  ) {
    return this.prismaService.notification.updateMany({
      where: { id: params.id, userId },
      data: { isRead: true },
    });
  }
}
