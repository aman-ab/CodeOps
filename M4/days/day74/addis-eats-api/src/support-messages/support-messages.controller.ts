import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiAuthRequired, ApiError } from '../common/decorators/api-docs.decorator';
import { SupportMessageDto } from './dto/support-message.dto';
import { Public } from '../common/decorators/public.decorator';
import { CreateSupportMessageDto } from './dto/create-support-message.dto';
import { SupportMessagesService } from './support-messages.service';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('support-messages')
@Controller('support-messages')
export class SupportMessagesController {
  constructor(private readonly supportMessages: SupportMessagesService) {}

  @Post()
  @Public()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Submit a support message; AI triage runs in the background' })
  @ApiCreatedResponse({ type: SupportMessageDto, description: 'Message accepted with PENDING classification; AI triage runs asynchronously.' })
  @ApiError(400, 'The message must be a string between 3 and 2000 characters.')
  create(@Body() body: CreateSupportMessageDto) {
    return this.supportMessages.create(body.message);
  }

  @Get()
  @Roles('staff')
  @ApiAuthRequired()
  @ApiOkResponse({ type: SupportMessageDto, isArray: true })
  @ApiError(403, 'Only staff may list support messages.')
  @ApiOperation({ summary: 'List support messages and their current triage status (in-memory demo)' })
  findAll() {
    return this.supportMessages.findAll();
  }

}
