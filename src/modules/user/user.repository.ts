import { Injectable } from '@nestjs/common';
import { PaginationQueryType } from 'src/common/schemas/request.schema';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  CreateUserBodyType,
  GetUsersInclueRoleSchema,
  GetUsersResType,
  UpdateUserStatusBodyType,
} from './user.schema';
import { zodToPrismaSelect } from 'src/utils/zod-prisma-select.util';
import { UserType } from 'src/common/schemas/user.schema';

@Injectable()
export class UserRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async list(pagination: PaginationQueryType): Promise<GetUsersResType> {
    const skip = (pagination.page - 1) * pagination.limit;
    const take = pagination.limit;
    const roleFilter = pagination.role
      ? {
          role: {
            name: pagination.role,
          },
        }
      : {};
    // console.log(zodToPrismaSelect(GetUsersInclueRoleSchema));
    const [data, totalItem] = await Promise.all([
      this.prismaService.user.findMany({
        where: {
          deletedAt: null,
          ...roleFilter,
        },
        omit: {
          password: true,
          totpSecret: true,
        },
        take,
        include: {
          role: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        skip,
      }),
      this.prismaService.user.count({
        where: {
          deletedAt: null,
        },
      }),
    ]);

    return {
      data,
      totalItem,
      page: pagination.page,
      limmit: pagination.limit,
      totalPage: Math.ceil(totalItem / pagination.limit),
    };
  }
  // update(
  //   where: { id: number },
  //   data: Partial<UserType>,
  // ): Promise<UserType | null> {
  //   return this.prismaService.user.update({
  //     where: {
  //       ...where,
  //       deletedAt: null,
  //     },
  //     data,
  //   });
  // }
  create({
    createdById,
    data,
  }: {
    createdById: number | null;
    data: CreateUserBodyType;
  }): Promise<Omit<UserType, 'password' | 'totpSecret'>> {
    return this.prismaService.user.create({
      data: {
        ...data,
        createdById,
      },
      omit: {
        password: true,
        totpSecret: true,
      },
    });
  }

  updateStatus({
    id,
    status,
    updatedById,
  }: {
    id: number;
    status: UpdateUserStatusBodyType['status'];
    updatedById: number;
  }) {
    return this.prismaService.user.update({
      where: { id },
      data:
        status === 'ACTIVE'
          ? { deletedAt: null, deletedById: null, updatedById }
          : { deletedAt: new Date(), deletedById: updatedById, updatedById },
      omit: {
        password: true,
        totpSecret: true,
      },
    });
  }

  async findShopRequests() {
    const shops = await this.prismaService.shop.findMany({
      where: { deletedAt: null },
      include: {
        account: {
          select: {
            name: true,
            email: true,
            avatar: true,
          },
        },
        addressShip: {
          select: {
            address: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return shops.map((shop) => ({
      id: shop.shopid,
      userId: shop.shopid,
      user: {
        name: shop.account.name,
        email: shop.account.email,
        avatar: shop.account.avatar,
      },
      shopName: shop.name,
      shopDescription: shop.description,
      shopAddress: shop.addressShip?.address || '',
      businessLicense: shop.taxCode || null,
      identityCardFront: null,
      identityCardBack: null,
      status: shop.status,
      createdAt: shop.createdAt,
      updatedAt: shop.updatedAt,
    }));
  }

  async handleShopRequest({
    requestId,
    status,
    sellerRoleId,
  }: {
    requestId: number;
    status: 'APPROVED' | 'REJECTED';
    sellerRoleId?: number;
  }) {
    return this.prismaService.$transaction(async (tx) => {
      const shop = await tx.shop.update({
        where: { shopid: requestId, deletedAt: null },
        data: { status },
      });

      if (status === 'APPROVED' && sellerRoleId) {
        await tx.user.update({
          where: { id: requestId },
          data: { roleId: sellerRoleId },
        });
      }

      return shop;
    });
  }

  delete(
    {
      id,
      deletedById,
    }: {
      id: number;
      deletedById: number;
    },
    isHard?: boolean,
  ): Promise<UserType> {
    return isHard
      ? this.prismaService.user.delete({
          where: {
            id,
          },
        })
      : this.prismaService.user.update({
          where: {
            id,
            deletedAt: null,
          },
          data: {
            deletedAt: new Date(),
            deletedById,
          },
        });
  }
}
