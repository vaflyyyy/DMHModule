import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RequirePermissions } from '../../common/security/permissions.decorator';
import {
  AuthGuard,
  PermissionsGuard,
  type AuthenticatedRequest,
} from '../../common/security/rbac.guard';
import { BillingService } from './billing.service';
import {
  CreateCatalogItemDto,
  CreateWriteOffDto,
  UpdateInvoiceStatusDto,
} from './dto/billing.dto';

@Controller('billing')
@UseGuards(AuthGuard, PermissionsGuard)
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('catalog')
  @RequirePermissions('billing:read')
  listCatalog() {
    return this.billingService.listCatalog();
  }

  @Post('catalog')
  @RequirePermissions('billing:write')
  createCatalogItem(@Body() dto: CreateCatalogItemDto) {
    return this.billingService.createCatalogItem(dto);
  }

  @Get('write-offs')
  @RequirePermissions('billing:read')
  listWriteOffs(@Query('admissionId') admissionId?: string) {
    return this.billingService.listWriteOffs(admissionId);
  }

  @Post('write-offs')
  @RequirePermissions('observations:write')
  createWriteOff(
    @Body() dto: CreateWriteOffDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.billingService.createWriteOff(
      dto,
      req.user?.sub,
      req.user?.email,
    );
  }

  @Get('invoices')
  @RequirePermissions('billing:read')
  listInvoices(@Query('admissionId') admissionId?: string) {
    return this.billingService.listInvoices(admissionId);
  }

  @Post('invoices/calculate/:admissionId')
  @RequirePermissions('billing:write')
  calculateInvoice(
    @Param('admissionId') admissionId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.billingService.calculateAndIssueInvoice(
      admissionId,
      req.user?.sub,
      req.user?.email,
    );
  }

  @Patch('invoices/:id/status')
  @RequirePermissions('billing:write')
  updateInvoiceStatus(
    @Param('id') id: string,
    @Body() dto: UpdateInvoiceStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.billingService.updateInvoiceStatus(
      id,
      dto.status,
      req.user?.sub,
      req.user?.email,
    );
  }
}
