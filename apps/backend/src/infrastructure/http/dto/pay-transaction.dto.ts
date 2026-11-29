import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Length, Matches, Max, Min } from 'class-validator';

export class PayTransactionDto {
  @ApiProperty({
    example: 'tok_stagtest_5113_xxxxxxxx',
    description: 'Card token created in the browser with the provider public key',
  })
  @IsString()
  @Matches(/^tok_[A-Za-z0-9_-]{4,120}$/, { message: 'cardToken is not a valid card token' })
  cardToken: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 36 })
  @IsInt()
  @Min(1)
  @Max(36)
  installments: number;

  @ApiProperty({ description: 'Terms & conditions acceptance token' })
  @IsString()
  @Length(10, 2048)
  acceptanceToken: string;

  @ApiProperty({ description: 'Personal data processing authorization token' })
  @IsString()
  @Length(10, 2048)
  personalDataAuthToken: string;
}
