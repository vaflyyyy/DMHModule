import { Controller, Get } from '@nestjs/common';
import { Public } from '../../common/security/permissions.decorator';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  check() {
    return this.healthService.getHealth();
  }
}
