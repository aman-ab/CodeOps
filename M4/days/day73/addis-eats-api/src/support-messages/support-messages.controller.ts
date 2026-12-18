import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { CreateSupportMessageDto } from './dto/create-support-message.dto';
import { SupportMessagesService } from './support-messages.service';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('Support messages')
@Controller('support-messages')
export class SupportMessagesController {
  constructor(private readonly supportMessages: SupportMessagesService) {}

  @Post()
  @Public()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Submit a support message; AI triage runs in the background' })
  @ApiCreatedResponse({ description: 'Message accepted with PENDING classification' })
  create(@Body() body: CreateSupportMessageDto) {
    return this.supportMessages.create(body.message);
  }

  @Get()
  @Roles('staff')
  @ApiOperation({ summary: 'List support messages and their current triage status (in-memory demo)' })
  findAll() {
    return this.supportMessages.findAll();
  }

}
