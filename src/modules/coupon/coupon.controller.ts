import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ZodSerializerDto } from 'nestjs-zod';
import { ActiveUser } from 'src/common/decorators/active-user.decorator';
import { GetParamsDTO } from 'src/common/dtos/request.dto';
import { MessageResDTO } from 'src/common/dtos/response.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { NotFoundRecordException } from 'src/common/errors';
import {
  CouponQueryDTO,
  CreateCouponBodyDTO,
  UpdateCouponBodyDTO,
} from './coupon.dto';

@Controller('coupon')
export class CouponController {
  constructor(private readonly prismaService: PrismaService) {}

  @Get()
  async list(@Query() query: CouponQueryDTO) {
    const skip = (query.page - 1) * query.limit;
    const where = { deletedAt: null };
    const [data, totalItem] = await Promise.all([
      this.prismaService.coupon.findMany({
        where,
        include: { discount: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prismaService.coupon.count({ where }),
    ]);

    return {
      data,
      totalItem,
      page: query.page,
      limmit: query.limit,
      totalPage: Math.ceil(totalItem / query.limit),
    };
  }

  @Post()
  async create(
    @Body() body: CreateCouponBodyDTO,
    @ActiveUser('userId') userId: number,
  ) {
    return this.prismaService.$transaction(async (tx) => {
      const discount = await tx.discount.create({
        data: {
          name: `Coupon ${body.code}`,
          type: 'GLOBAL',
          valueType: body.valueType,
          value: body.value,
          startAt: body.startAt,
          endAt: body.endAt,
          createdById: userId,
        },
      });

      return tx.coupon.create({
        data: {
          code: body.code.toUpperCase(),
          totalQuantity: body.totalQuantity,
          perUserLimit: body.perUserLimit,
          minOrderValue: body.minOrderValue,
          isActive: body.isActive,
          discountId: discount.id,
          startAt: body.startAt,
          endAt: body.endAt,
          createdById: userId,
        },
        include: { discount: true },
      });
    });
  }

  @Patch('/:id')
  async update(
    @Param() params: GetParamsDTO,
    @Body() body: UpdateCouponBodyDTO,
    @ActiveUser('userId') userId: number,
  ) {
    const existing = await this.prismaService.coupon.findFirst({
      where: { id: params.id, deletedAt: null },
    });
    if (!existing) throw NotFoundRecordException;

    return this.prismaService.coupon.update({
      where: { id: params.id },
      data: {
        ...(body.code !== undefined ? { code: body.code.toUpperCase() } : {}),
        ...(body.totalQuantity !== undefined
          ? { totalQuantity: body.totalQuantity }
          : {}),
        ...(body.perUserLimit !== undefined
          ? { perUserLimit: body.perUserLimit }
          : {}),
        ...(body.minOrderValue !== undefined
          ? { minOrderValue: body.minOrderValue }
          : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        ...(body.startAt !== undefined ? { startAt: body.startAt } : {}),
        ...(body.endAt !== undefined ? { endAt: body.endAt } : {}),
        updatedById: userId,
      },
      include: { discount: true },
    });
  }

  @Delete('/:id')
  @ZodSerializerDto(MessageResDTO)
  async remove(
    @Param() params: GetParamsDTO,
    @ActiveUser('userId') userId: number,
  ) {
    const existing = await this.prismaService.coupon.findFirst({
      where: { id: params.id, deletedAt: null },
    });
    if (!existing) throw NotFoundRecordException;

    await this.prismaService.coupon.update({
      where: { id: params.id },
      data: { deletedAt: new Date(), deletedById: userId },
    });
    return { message: 'Delete coupon successfully' };
  }
}
