# Cloud Café upgrade: what's left to build

Your current design, colours and pages stay the same. Most of the brief is already working: database, menu, cart, checkout, order numbers, order tracking, bank accounts, private receipts, payment checking, gallery, café info and the admin center. This plan covers only what's missing.

## 1. Product sizes and options
- In the admin, a product can have one fixed price, or several sizes (for example صغير / وسط / كبير), each with its own price.
- On the menu, products with sizes show "يبدأ من …". Customers must pick a size before adding to the cart.
- Each size is a separate line in the cart, with the correct totals.
- Prices are always recalculated on the server, so a customer can't change a price.

## 2. Product search
- A search box on the menu page that matches part of a word, in Arabic or English.
- Works together with the selected category.
- Shows a clear message when nothing matches.
- A search box in the admin products list too.

## 3. Remove delivery
- Only "داخل الكافيه" and "سفري" can be chosen at checkout. The address fields go away.
- Old delivery orders still show correctly in the admin.

## 4. Staff and permissions
- Roles: Owner, Administrator, Product Manager, Order Manager, Payment Manager, Content Editor.
- The owner can add staff by email, give them a role, adjust individual permissions, or turn an account off.
- Staff only see the admin sections they're allowed to use, and the database enforces the same rules.
- The current first admin becomes the Owner.

## 5. Activity log
- Records who did what and when: price changes, order status changes, receipt approvals and rejections, staff changes.
- A new admin tab where the owner can view the log.

## 6. Dashboard numbers and final checks
- Add totals by order status and a list of the latest orders to the overview.
- Go through the brief's 45-point test list and fix anything that fails.

## Technical details
- New tables: `product_options` (product_id, name, price, sort_order, is_active), `staff_permissions` (user_id, permission key), `activity_log`.
- New `app_role` values: owner, product_manager, order_manager, payment_manager, content_editor. Add a `has_permission(uid, perm)` security-definer function and switch the access rules for each table over to it.
- `order_items` gets `option_id` and `option_name`. `createOrder` checks the option against the product and uses its price from the database.
- Staff invites use a server function that checks the caller is the owner before using the admin client. Triggers write to the activity log.
- The `delivery` value stays in the enum for old orders but is hidden in the interface and rejected by the server.
