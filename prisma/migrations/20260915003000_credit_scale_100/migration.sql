-- Scale all credit amounts to fixed-point (1 Credit = 100 units).
UPDATE "users" SET "credit_balance" = "credit_balance" * 100;
UPDATE "wallet_ledger" SET "amount" = "amount" * 100, "balance_after" = "balance_after" * 100;
UPDATE "deposits" SET "credits_amount" = "credits_amount" * 100;
UPDATE "bot_prices" SET "credits_per_period" = "credits_per_period" * 100;
