CREATE TABLE `brands` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`country` varchar(100),
	`website` varchar(255),
	CONSTRAINT `brands_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_brand_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`description` varchar(500),
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_category_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `product_sizes` (
	`product_id` int unsigned NOT NULL,
	`size` decimal(3,1) NOT NULL,
	`stock` smallint unsigned NOT NULL DEFAULT 0,
	CONSTRAINT `product_sizes_product_id_size_pk` PRIMARY KEY(`product_id`,`size`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` varchar(2000),
	`price` decimal(10,2) NOT NULL,
	`color` varchar(50) NOT NULL,
	`gender` enum('men','women','unisex') NOT NULL,
	`image_url` varchar(255),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`brand_id` int unsigned NOT NULL,
	`category_id` int unsigned NOT NULL,
	CONSTRAINT `products_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `product_sizes` ADD CONSTRAINT `product_sizes_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_brand_id_brands_id_fk` FOREIGN KEY (`brand_id`) REFERENCES `brands`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE restrict ON UPDATE no action;