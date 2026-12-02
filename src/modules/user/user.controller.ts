import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { UserService } from './user.service';
import {
  GetUserParamsDTO,
  GetUserByIdResDTO,
  GetUsersQueryDTO,
  GetUsersResDTO,
  UpdateUserBodyDTO,
  UpdateUserResDTO,
  CreateUserBodyDTO,
  CreateUserResDTO,
  HandleShopRequestBodyDTO,
  HandleShopRequestParamsDTO,
  UpdateUserStatusBodyDTO,
} from './user.dto';
import { ZodSerializerDto } from 'nestjs-zod';
import { ActiveUser } from 'src/common/decorators/active-user.decorator';
import { ActiveRolePermissions } from 'src/common/decorators/active-role-permissions.decorator';
import { MessageResDTO } from 'src/common/dtos/response.dto';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @ZodSerializerDto(GetUsersResDTO)
  getAllUser(@Query() query: GetUsersQueryDTO) {
    return this.userService.getAllUsers(query);
  }

  @Get('shop-requests')
  getShopRequests() {
    return this.userService.getShopRequests();
  }

  @Post('shop-requests/:requestId/handle')
  @ZodSerializerDto(MessageResDTO)
  handleShopRequest(
    @Param() params: HandleShopRequestParamsDTO,
    @Body() body: HandleShopRequestBodyDTO,
  ) {
    return this.userService.handleShopRequest({
      requestId: params.requestId,
      body,
    });
  }

  @Get('/:id')
  @ZodSerializerDto(GetUserByIdResDTO)
  getById(@Param() params: GetUserParamsDTO) {
    return this.userService.getUserById(params.id);
  }

  @Post()
  @ZodSerializerDto(CreateUserResDTO)
  createUser(
    @Body() body: CreateUserBodyDTO,
    @ActiveUser('userId') userId: number,
    @ActiveRolePermissions('name') roleName: string,
  ) {
    return this.userService.createUser({
      data: body,
      updatedById: userId,
      updatedByRoleName: roleName,
    });
  }

  @Patch('/:id/status')
  @ZodSerializerDto(UpdateUserResDTO)
  updateUserStatus(
    @Body() body: UpdateUserStatusBodyDTO,
    @Param() params: GetUserParamsDTO,
    @ActiveUser('userId') userId: number,
    @ActiveRolePermissions('name') roleName: string,
  ) {
    return this.userService.updateUserStatus({
      id: params.id,
      status: body.status,
      updatedById: userId,
      updatedByRoleName: roleName,
    });
  }

  @Patch('/:id')
  @ZodSerializerDto(UpdateUserResDTO)
  updateUser(
    @Body() body: UpdateUserBodyDTO,
    @Param() params: GetUserParamsDTO,
    @ActiveUser('userId') userId: number,
    @ActiveRolePermissions('name') roleName: string,
  ) {
    return this.userService.updateUser({
      id: params.id,
      data: body,
      updatedById: userId,
      updatedByRoleName: roleName,
    });
  }

  @Delete('/:id')
  @ZodSerializerDto(MessageResDTO)
  deleteUser(
    @Param() params: GetUserParamsDTO,
    @ActiveUser('userId') userId: number,
    @ActiveRolePermissions('name') roleName: string,
  ) {
    return this.userService.deleteUser({
      id: params.id,
      deletedById: userId,
      deletedByRoleName: roleName,
    });
  }
}
