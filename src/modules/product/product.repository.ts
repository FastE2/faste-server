import { Injectable } from '@nestjs/common';
import { PaginationQueryType } from 'src/common/schemas/request.schema';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  CreateProductBodyType,
  CreateProductInDBBodyType,
  GetProductsQueryType,
  GetProductsManageQueryType,
  UpdateProductBodyType,
} from './product.schema';
import { ROLE_NAME } from 'src/common/constants/role-base.constant';
import { Prisma } from '@prisma/client';
import { PRODUCT_STATUS, SortBy } from 'src/common/constants/product.constant';
import { normalize } from 'src/common/helpers/normalize.helper';

type ExtendedProductBodyType = Omit<CreateProductBodyType, 'skus'> & {
  skus: (CreateProductBodyType['skus'][number] & {
    attributes: Record<string, string>;
    skuCode: string;
  })[];
};

@Injectable()
export class ProductRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async findAllPublic(query: GetProductsQueryType): Promise<any> {
    const {
      limit,
      orderBy,
      page,
      sortBy,
      brandIds,
      categories,
      createdById,
      maxPrice,
      minPrice,
      name,
    } = query;
    console.log(query);
    const skip = (page - 1) * limit;
    const take = limit;

    const where: Prisma.ProductWhereInput = {
      status: 'PUBLISHED',
      deletedAt: null,
      shopId: createdById ? createdById : undefined,
      publishedAt: {
        lte: new Date(),
        not: null,
      },
    };
    if (name) {
      where.name = {
        contains: name,
        mode: 'insensitive',
      };
    }
    if (brandIds && brandIds.length > 0) {
      where.brandId = {
        in: brandIds,
      };
    }
    if (categories && categories.length > 0) {
      where.categories = {
        some: {
          category: {
            id: {
              in: categories,
            },
          },
        },
      };
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.basePrice = {
        gte: minPrice,
        lte: maxPrice,
      };
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.basePrice = {
        gte: minPrice,
        lte: maxPrice,
      };
    }
    const [data, totalItem] = await Promise.all([
      this.prismaService.product.findMany({
        where,
        include: {
          skus: {
            select: {
              price: true,
            },
          },
          _count: {
            select: { likes: true },
          },
        },
        take,
        skip,
      }),
      this.prismaService.product.count({
        where,
      }),
    ]);

    return {
      data,
      totalItem,
      page,
      limit,
      totalPage: Math.ceil(totalItem / limit),
    };
  }

  async findAllPublicByShop(
    query: GetProductsQueryType,
    id: number,
  ): Promise<any> {
    const {
      limit = 10,
      orderBy,
      page = 1,
      sortBy,
      brandIds,
      categories,
      maxPrice,
      minPrice,
      name,
    } = query;
    console.log(query);
    const skip = (page - 1) * limit;
    const take = limit;

    const where: Prisma.ProductWhereInput = {
      status: 'PUBLISHED',
      deletedAt: null,
      shopId: id,
      publishedAt: {
        lte: new Date(),
        not: null,
      },
    };
    if (name) {
      where.name = {
        contains: name,
        mode: 'insensitive',
      };
    }
    if (brandIds && brandIds.length > 0) {
      where.brandId = {
        in: brandIds,
      };
    }
    if (categories && categories.length > 0) {
      where.categories = {
        some: {
          category: {
            id: {
              in: categories,
            },
          },
        },
      };
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.basePrice = {
        gte: minPrice,
        lte: maxPrice,
      };
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.basePrice = {
        gte: minPrice,
        lte: maxPrice,
      };
    }
    const [data, totalItem] = await Promise.all([
      this.prismaService.product.findMany({
        where,
        include: {
          skus: {
            select: {
              price: true,
            },
          },
          _count: {
            select: { likes: true },
          },
        },
        take,
        skip,
      }),
      this.prismaService.product.count({
        where,
      }),
    ]);

    return {
      data,
      totalItem,
      page,
      limit,
      totalPage: Math.ceil(totalItem / limit),
    };
  }

  // public api
  async findOneUniquePublic(
    uniqueValue: { id: number } | { slugId: string },
  ): Promise<any> {
    return this.prismaService.product.findFirst({
      where: {
        ...uniqueValue,
        status: 'PUBLISHED',
        deletedAt: null,
      },
      include: {
        productTranslations: {
          where: {
            deletedAt: null,
          },
        },
        skus: {
          where: { deletedAt: null },
          omit: {
            deletedAt: true,
            deletedById: true,
            skuCode: true,
            updatedAt: true,
            updatedById: true,
          },
        },
        shop: {
          select: {
            shopid: true,
            name: true,
            logo: true,
            slug: true,
            createdAt: true,
            description: true,
            addressShip: true,
          },
        },
        categories: {
          include: {
            category: {
              select: {
                name: true,
                description: true,
              },
            },
          },
        },
        brand: {
          omit: {
            deletedAt: true,
            deletedById: true,
            id: true,
            createdById: true,
          },
          include: {
            translations: {
              where: {
                deletedAt: null,
              },
              select: {
                name: true,
                description: true,
              },
            },
          },
        },
      },
    });
  }

  // Seller/Admin
  async findAll({
    pagination,
    where,
  }: {
    pagination: GetProductsManageQueryType;
    where: Prisma.ProductWhereInput;
  }) {
    const skip = (pagination.page - 1) * pagination.limit;
    const take = pagination.limit;

    const queryWhere: Prisma.ProductWhereInput = {
      ...where,
    };

    if (pagination.status) {
      queryWhere.status = pagination.status;
    }

    if (pagination.sku) {
      queryWhere.skus = {
        some: {
          skuCode: {
            contains: pagination.sku,
            mode: 'insensitive',
          },
          deletedAt: null,
        },
      };
    }

    if (pagination.name) {
      queryWhere.name = {
        contains: pagination.name,
        mode: 'insensitive',
      };
    }

    if (pagination.brandIds && pagination.brandIds.length > 0) {
      queryWhere.brandId = {
        in: pagination.brandIds,
      };
    }

    if (pagination.categories && pagination.categories.length > 0) {
      queryWhere.categories = {
        some: {
          category: {
            id: {
              in: pagination.categories,
            },
          },
        },
      };
    }

    if (
      pagination.minPrice !== undefined ||
      pagination.maxPrice !== undefined
    ) {
      queryWhere.basePrice = {
        gte: pagination.minPrice,
        lte: pagination.maxPrice,
      };
    }

    const [data, totalItem] = await Promise.all([
      this.prismaService.product.findMany({
        where: queryWhere,
        include: { brand: true, categories: true, skus: true, discounts: true },
        take,
        skip,
      }),
      this.prismaService.product.count({
        where: queryWhere,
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

  // Seller/Admin
  async findById(where: Prisma.ProductWhereInput) {
    return this.prismaService.product.findFirst({
      where,
      include: {
        productTranslations: {
          where: {
            deletedAt: null,
          },
        },
        skus: {
          where: { deletedAt: null },
        },
        categories: {
          include: {
            category: true,
          },
        },
        brand: {
          include: {
            translations: {
              where: {
                deletedAt: null,
              },
            },
          },
        },
      },
    });
  }

  create({
    createdById,
    data,
  }: {
    createdById: number;
    data: CreateProductInDBBodyType;
  }): Promise<any> {
    const { skus, categories, ...productData } = data;
    const now: Date | null =
      productData.status === PRODUCT_STATUS.PUBLISHED ? new Date() : null;
    return this.prismaService.product
      .create({
        data: {
          ...productData,
          publishedAt: now,
          shopId: createdById,
          categories: {
            createMany: {
              data: categories.map((id) => ({
                categoryId: id,
              })),
            },
          },
          skus: {
            createMany: {
              data: skus.map((sku) => ({
                ...sku,
                shopId: createdById,
              })),
            },
          },
        },
        include: {
          productTranslations: {
            where: {
              deletedAt: null,
            },
          },
          skus: {
            where: { deletedAt: null },
          },
          categories: {
            include: {
              category: true,
            },
          },
          brand: {
            include: {
              translations: {
                where: {
                  deletedAt: null,
                },
              },
            },
          },
        },
      })
      .then((product) => {
        return {
          ...product,
          categories: product.categories.filter(
            (category) => category.category.deletedAt === null,
          ),
        };
      });
  }

  async update({
    id,
    updatedById,
    data,
  }: {
    id: number;
    updatedById: number;
    data: UpdateProductBodyType;
  }): Promise<any> {
    const { skus, categories, ...productData } = data;
    const existingSkusInDB = await this.prismaService.sKU.findMany({
      where: {
        productId: id,
        deletedAt: null,
      },
    });

    // Bad performance
    // const skusDeleteIds = existingSkusInDB
    //   .filter((skuInDB) =>
    //     skus.every(
    //       (skuInPayload) => skuInDB.attributes !== skuInPayload.attributes,
    //     ),
    //   )
    //   .map((skuDelete) => skuDelete.id);

    // optimize performance
    const payloadSetSku = new Set(skus.map((sku) => normalize(sku.attributes)));
    const DBSetSku = new Set(
      existingSkusInDB.map((sku) =>
        normalize(sku.attributes as Record<string, string>),
      ),
    );

    // TH 1: tìm sku không có trong payload nhưng kh có trong db (sẽ xóa sku) (lấy ra id)
    const skusToDeleteIds = existingSkusInDB
      .filter(
        (skuInDB) =>
          !payloadSetSku.has(
            normalize(skuInDB.attributes as Record<string, string>),
          ),
      )
      .map((skuDelete) => skuDelete.id);

    // TH 2: tìm sku có trong payload nhưng kh có trong db (sẽ tạo mới sku)
    const skusToCreate = skus.filter(
      (skuInPayload) => !DBSetSku.has(normalize(skuInPayload.attributes)),
    );

    // TH 3: tìm sku có trong payload nhưng có trong db (sẽ cập nhật sku)
    const skusToUpdate = existingSkusInDB.filter((skuInDB) =>
      payloadSetSku.has(
        normalize(skuInDB.attributes as Record<string, string>),
      ),
    );
    const now: Date | null =
      productData.status === PRODUCT_STATUS.PUBLISHED ? new Date() : null;
    await this.prismaService.$transaction([
      // cập nhật product chưa tháo tác đến sku
      this.prismaService.product.update({
        where: {
          id,
          deletedAt: null,
        },
        data: {
          ...productData,
          publishedAt: now,
          updatedById,
        },
      }),

      this.prismaService.$executeRaw`
    DELETE FROM "ProductCategory"
    WHERE "productId" = ${id}
    AND "categoryId" NOT IN (SELECT unnest(${categories}::int[]));
  `,
      this.prismaService.$executeRaw`
    INSERT INTO "ProductCategory" ("productId", "categoryId")
    SELECT ${id}, unnest(${categories}::int[])
    ON CONFLICT DO NOTHING;
  `,
      // xóa sku
      this.prismaService.sKU.updateMany({
        where: {
          id: {
            in: skusToDeleteIds,
          },
        },
        data: {
          deletedAt: new Date(),
          deletedById: updatedById,
        },
      }),

      this.prismaService.sKU.updateMany({
        data: skusToUpdate.map((sku) => ({
          ...sku,
          updatedById,
        })),
      }),

      // tạo mới sku
      this.prismaService.sKU.createMany({
        data: skusToCreate.map((sku) => ({
          ...sku,
          productId: id,
          shopId: updatedById,
        })),
      }),
    ]);

    const productUpdate = this.prismaService.product.findFirst({
      where: {
        id,
        deletedAt: null,
      },
      include: {
        productTranslations: {
          where: {
            deletedAt: null,
          },
        },
        skus: {
          where: { deletedAt: null },
        },
        categories: {
          include: {
            category: true,
          },
        },
        brand: {
          include: {
            translations: {
              where: {
                deletedAt: null,
              },
            },
          },
        },
      },
    });

    return productUpdate;
  }

  async updateStatus({
    id,
    status,
    updatedById,
  }: {
    id: number;
    status: Prisma.ProductUpdateInput['status'];
    updatedById: number;
  }) {
    return this.prismaService.product.update({
      where: {
        id,
        deletedAt: null,
      },
      data: {
        status,
        updatedById,
        ...(status === 'PUBLISHED' ? { publishedAt: new Date() } : {}),
      },
    });
  }

  async delete(
    {
      id,
      deletedById,
    }: {
      id: number;
      deletedById: number;
    },
    isHard?: boolean,
  ): Promise<any> {
    if (isHard) {
      return this.prismaService.product.delete({
        where: {
          id,
        },
      });
    }
    const now = new Date();
    const [product] = await Promise.all([
      this.prismaService.product.update({
        where: {
          id,
          deletedAt: null,
        },
        data: {
          deletedAt: now,
          deletedById,
        },
      }),
      this.prismaService.productTranslation.updateMany({
        where: {
          productId: id,
          deletedAt: null,
        },
        data: {
          deletedAt: now,
          deletedById,
        },
      }),
      this.prismaService.sKU.updateMany({
        where: {
          productId: id,
          deletedAt: null,
        },
        data: {
          deletedAt: now,
          deletedById,
        },
      }),
    ]);
    return product;
  }
}
