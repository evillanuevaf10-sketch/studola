#!/bin/bash
# Replace bg-white dark:bg-card with bg-card (exact pattern)
find /home/ubuntu/medpass/client/src -name "*.tsx" -exec sed -i 's/bg-white dark:bg-card/bg-card/g' {} +

# Replace standalone bg-white with bg-card, but NOT bg-white/XX (opacity variants)
# This regex matches bg-white followed by a space, quote, or end-of-class boundary, NOT followed by /
find /home/ubuntu/medpass/client/src -name "*.tsx" -exec sed -i -E 's/bg-white([" ])/bg-card\1/g' {} +
find /home/ubuntu/medpass/client/src -name "*.tsx" -exec sed -i -E 's/bg-white$/bg-card/g' {} +

# Replace bg-white, (with comma) 
find /home/ubuntu/medpass/client/src -name "*.tsx" -exec sed -i 's/bg-white,/bg-card,/g' {} +

# Replace rounded-2xl with rounded-xl for consistency
find /home/ubuntu/medpass/client/src/pages -name "*.tsx" -exec sed -i 's/rounded-2xl/rounded-xl/g' {} +
find /home/ubuntu/medpass/client/src/pages -name "*.tsx" -exec sed -i 's/rounded-3xl/rounded-xl/g' {} +

echo "Done"
