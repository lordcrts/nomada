import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsISO31661Alpha2,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const PHONE = /^\+?[0-9]{7,15}$/;
const NAME = /^[\p{L}][\p{L} .'-]*$/u;

export class CustomerDto {
  @ApiProperty({ example: 'jane.doe@example.com' })
  @IsEmail()
  @Length(5, 254)
  email: string;

  @ApiProperty({ example: 'Jane Doe' })
  @IsString()
  @Length(3, 120)
  @Matches(NAME, { message: 'fullName contains invalid characters' })
  fullName: string;

  @ApiProperty({ example: '+573001234567' })
  @Matches(PHONE, { message: 'phoneNumber must have 7 to 15 digits' })
  phoneNumber: string;
}

export class DeliveryDto {
  @ApiPropertyOptional({ example: 'Jane Doe', description: 'Defaults to customer full name' })
  @IsOptional()
  @IsString()
  @Length(3, 120)
  recipientName?: string;

  @ApiProperty({ example: 'Calle 10 # 43A-30' })
  @IsString()
  @Length(5, 200)
  addressLine1: string;

  @ApiPropertyOptional({ example: 'Apto 501' })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  addressLine2?: string;

  @ApiProperty({ example: 'Medellín' })
  @IsString()
  @Length(2, 80)
  city: string;

  @ApiProperty({ example: 'Antioquia' })
  @IsString()
  @Length(2, 80)
  region: string;

  @ApiPropertyOptional({ example: '050021' })
  @IsOptional()
  @Matches(/^[0-9A-Za-z -]{3,12}$/, { message: 'postalCode is invalid' })
  postalCode?: string;

  @ApiPropertyOptional({ example: 'CO', default: 'CO' })
  @IsOptional()
  @IsISO31661Alpha2()
  country?: string;

  @ApiProperty({ example: '+573001234567' })
  @Matches(PHONE, { message: 'phoneNumber must have 7 to 15 digits' })
  phoneNumber: string;
}

export class CreateTransactionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId: string;

  @ApiProperty({ format: 'uuid', description: 'Selected color + size of the product' })
  @IsUUID()
  variantId: string;

  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(100)
  quantity: number;

  @ApiProperty({ type: CustomerDto })
  @ValidateNested()
  @Type(() => CustomerDto)
  customer: CustomerDto;

  @ApiProperty({ type: DeliveryDto })
  @ValidateNested()
  @Type(() => DeliveryDto)
  delivery: DeliveryDto;
}
