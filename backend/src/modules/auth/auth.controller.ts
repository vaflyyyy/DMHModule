import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { Public } from '../../common/security/permissions.decorator';
import {
  AuthGuard,
  type AuthenticatedRequest,
} from '../../common/security/rbac.guard';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto, @Req() request: AuthenticatedRequest) {
    return this.authService.login(dto, {
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });
  }

  @UseGuards(AuthGuard)
  @Get('me')
  me(@Req() request: AuthenticatedRequest) {
    return this.authService.getProfile(request.user!.sub);
  }
}
