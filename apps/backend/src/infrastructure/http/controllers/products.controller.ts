import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { GetProductUseCase } from '../../../application/use-cases/products/get-product.use-case';
import { ListProductsUseCase } from '../../../application/use-cases/products/list-products.use-case';
import { Product } from '../../../domain/models/product';
import { resolveOrThrow } from '../shared/result-to-http';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
  ) {}

  @Get()
  @ApiOkResponse({ description: 'Products with available stock' })
  list(): Promise<Product[]> {
    return resolveOrThrow(this.listProducts.execute());
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Product detail' })
  @ApiNotFoundResponse()
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<Product> {
    return resolveOrThrow(this.getProduct.execute(id));
  }
}
