import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  optionalStoreIdPipe,
  RecordIdPipe,
} from '../common/record-validation.js';
import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductValidationPipe } from './dto/product-validation.pipe.js';
import { ProductEditGuard } from './product-edit.guard.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  create(@Body(ProductValidationPipe) createProductDto: CreateProductDto) {
    return this.productsService.create(createProductDto);
  }

  @Get()
  findAll(@Query('storeId', optionalStoreIdPipe) storeId?: string) {
    return this.productsService.findAll(storeId);
  }

  @Get(':id')
  findOne(@Param('id', RecordIdPipe) id: number) {
    return this.productsService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(ProductEditGuard)
  update(
    @Param('id', RecordIdPipe) id: number,
    @Body(ProductValidationPipe) updateProductDto: UpdateProductDto,
  ) {
    return this.productsService.update(id, updateProductDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', RecordIdPipe) id: number) {
    return this.productsService.remove(id);
  }
}
