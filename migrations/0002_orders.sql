CREATE TABLE `order_items` (
	`order_id` int unsigned NOT NULL,
	`product_id` int unsigned NOT NULL,
	`size` decimal(3,1) NOT NULL,
	`quantity` smallint unsigned NOT NULL,
	`unit_price` decimal(10,2) NOT NULL,
	CONSTRAINT `order_items_order_id_product_id_size_pk` PRIMARY KEY(`order_id`,`product_id`,`size`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`status` enum('pending','shipped','delivered','cancelled') NOT NULL DEFAULT 'pending',
	`shipping_address` varchar(500) NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`user_id` int unsigned NOT NULL,
	CONSTRAINT `orders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;