import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Param,
  Query,
} from '@nestjs/common';
import { ActiveRolePermissions } from '../../common/decorators/active-role-permissions.decorator';
import { ROLE_NAME } from '../../common/constants/role-base.constant';
import { ActiveUser } from '../../common/decorators/active-user.decorator';
import {
  AiChatBodyDTO,
  AiConversationParamsDTO,
  AiHistoryQueryDTO,
  AiMonitorQueryDTO,
} from './ai.dto';
import { AiService } from './ai.service';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('conversations')
  listConversations(
    @ActiveUser('userId') userId: number,
    @Query() query: AiHistoryQueryDTO,
  ) {
    return this.aiService.listConversations(userId, query);
  }

  @Get('conversations/:id/messages')
  listMessages(
    @ActiveUser('userId') userId: number,
    @Param() params: AiConversationParamsDTO,
    @Query() query: AiHistoryQueryDTO,
  ) {
    return this.aiService.listMessages(userId, params.id, query);
  }

  @Get('monitor')
  monitor(
    @ActiveRolePermissions('name') roleName: string,
    @Query() query: AiMonitorQueryDTO,
  ) {
    if (roleName !== ROLE_NAME.ADMIN) {
      throw new ForbiddenException();
    }
    return this.aiService.monitor(query);
  }

  @Post('chat')
  @HttpCode(HttpStatus.OK)
  chat(@Body() body: AiChatBodyDTO, @ActiveUser('userId') userId: number) {
    return this.aiService.chat({ ...body, user_id: userId });
  }
}
