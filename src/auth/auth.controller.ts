import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { readBearerToken } from './bearer-token.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  login(@Body() body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Body must be a JSON object');
    }
    const { email, username, password } = body as Record<string, unknown>;
    const identifier = email ?? username;
    const normalizedEmail =
      typeof identifier === 'string' ? identifier.trim().toLowerCase() : '';
    if (
      normalizedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      throw new BadRequestException('Provide a valid email or username');
    }
    if (
      typeof password !== 'string' ||
      password.length === 0 ||
      password.length > 1024
    ) {
      throw new BadRequestException(
        'Provide a password of up to 1024 characters',
      );
    }
    return this.auth.login(normalizedEmail, password);
  }

  @Get('session')
  @Header('Cache-Control', 'no-store')
  getSession(@Headers('authorization') authorization: string | undefined) {
    return this.auth.getSession(readBearerToken(authorization));
  }

  @Delete('session')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Headers('authorization') authorization: string | undefined) {
    this.auth.logout(readBearerToken(authorization));
  }
}
