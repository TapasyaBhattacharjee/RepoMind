import { Workspace, SemanticQueryResult, ImpactAnalysis, CodeSymbol, FileItem } from './types';

export const WORKSPACES: Workspace[] = [
  {
    id: 'acme-commerce',
    name: 'acme-commerce',
    branch: 'main',
    filesCount: 1284,
    classesCount: 342,
    functionsCount: 8901,
    languages: ['TS', 'Py', 'Go'],
    testsCount: 4092,
    modulesCount: 12,
    coverage: 87.4,
    complexity: 'Avg 4.2',
    maxDependencyDepth: 6,
  },
  {
    id: 'core-services',
    name: 'core-services',
    branch: 'main',
    filesCount: 940,
    classesCount: 215,
    functionsCount: 5430,
    languages: ['TS', 'Go'],
    testsCount: 3120,
    modulesCount: 8,
    coverage: 91.2,
    complexity: 'Avg 3.8',
    maxDependencyDepth: 5,
  },
  {
    id: 'fintech-gateway',
    name: 'fintech-gateway',
    branch: 'staging',
    filesCount: 1850,
    classesCount: 512,
    functionsCount: 11200,
    languages: ['Go', 'Rust', 'TS'],
    testsCount: 6500,
    modulesCount: 16,
    coverage: 94.8,
    complexity: 'Avg 5.1',
    maxDependencyDepth: 8,
  },
];

export const MOCK_QUERY_PRESETS: Record<string, SemanticQueryResult> = {
  "What happens when a user places an order?": {
    timeMs: 1200,
    query: "What happens when a user places an order?",
    summary: "The order placement flow is orchestrated by the OrderService and follows a strict synchronous transaction model before delegating to asynchronous queues.",
    steps: [
      {
        num: 1,
        title: "Validation",
        description: "Payload is parsed against OrderCreateSchema. Throws 400 immediately on failure."
      },
      {
        num: 2,
        title: "Inventory Reservation",
        description: "InventoryClient.reserve() is called. This uses Redis locking to prevent race conditions during high-volume sales."
      },
      {
        num: 3,
        title: "Payment Authorization",
        description: "Interfaces with Stripe API to hold funds. If failed, reservation from step 2 is explicitly rolled back."
      },
      {
        num: 4,
        title: "Event Dispatch",
        description: "Emits OrderPlacedEvent to Kafka for downstream processing (emails, shipping)."
      }
    ],
    references: [
      { file: "src/services/order_service.ts", lines: "Lines 18-91" },
      { file: "src/schemas/order.ts", lines: "Lines 4-32" }
    ],
    callers: [
      { name: "CheckoutController.post", path: "api/controllers/checkout.ts:45" },
      { name: "SubscriptionWorker.renew", path: "workers/billing/renew.ts:112" }
    ],
    usedTypes: ["OrderPayload", "OrderResult", "InventoryClient"],
    activeFileCode: {
      filename: "order_service.ts",
      startLine: 18,
      codeLines: [
        { num: 18, text: "export class OrderService {" },
        { num: 19, text: "    private inventoryClient: InventoryClient;" },
        { num: 20, text: "    private paymentGateway: PaymentGateway;" },
        { num: 21, text: "" },
        { num: 22, text: "    constructor(deps: OrderServiceDeps) {" },
        { num: 23, text: "        this.inventoryClient = deps.inventoryClient;" },
        { num: 24, text: "        this.paymentGateway = deps.paymentGateway;" },
        { num: 25, text: "    }" },
        { num: 26, text: "" },
        { num: 27, text: "    public async createOrder(payload: OrderPayload): Promise<OrderResult> {" },
        { num: 28, text: "        // 1. Validation", highlight: true },
        { num: 29, text: "        const validData = OrderSchema.parse(payload);", highlight: true },
        { num: 30, text: "" },
        { num: 31, text: "        // 2. Inventory Check & Lock", highlight: true },
        { num: 32, text: "        const lockId = await this.inventoryClient.reserve(validData.items);", highlight: true },
        { num: 33, text: "        if (!lockId) {" },
        { num: 34, text: "            throw new InventoryExhaustedError(\"Items unavailable\");" },
        { num: 35, text: "        }" },
        { num: 36, text: "        " },
        { num: 37, text: "        // 3. Payment Hold", highlight: true },
        { num: 38, text: "        const tx = await this.paymentGateway.authorize(validData.paymentToken, validData.total);", highlight: true },
        { num: 39, text: "        if (tx.status !== 'APPROVED') {" },
        { num: 40, text: "            await this.inventoryClient.release(lockId);" },
        { num: 41, text: "            throw new PaymentFailedError(tx.reason);" },
        { num: 42, text: "        }" },
        { num: 43, text: "" },
        { num: 44, text: "        // 4. Kafka Event Publish", highlight: true },
        { num: 45, text: "        await this.events.emit('order.placed', { orderId: tx.orderId, items: validData.items });", highlight: true },
        { num: 46, text: "        return { id: tx.orderId, status: 'CONFIRMED' };" },
        { num: 47, text: "    }" },
        { num: 48, text: "}" }
      ]
    }
  },
  "Where is authentication implemented?": {
    timeMs: 850,
    query: "Where is authentication implemented?",
    summary: "Authentication is decentralized into core JWT issuance, API Gateway request validation middleware, and client session state persistence.",
    steps: [
      {
        num: 1,
        title: "JWT Token Generation",
        description: "Core signing algorithm in /services/auth/src/jwt.ts handles secret rotation & access token expiration."
      },
      {
        num: 2,
        title: "Gateway Middleware Validation",
        description: "API Gateway intercepts incoming HTTP headers and validates bearer signatures in Go middleware."
      },
      {
        num: 3,
        title: "Client State Hydration",
        description: "Frontend hydrates session state via /frontend/lib/session.ts utilizing encrypted cookies."
      }
    ],
    references: [
      { file: "/services/auth/src/jwt.ts", lines: "Core token generation" },
      { file: "/api-gateway/middleware/auth.go", lines: "Request validation" },
      { file: "/frontend/lib/session.ts", lines: "Client state" }
    ],
    callers: [
      { name: "AuthMiddleware.Authenticate", path: "api-gateway/middleware/auth.go:32" },
      { name: "SessionProvider.useAuth", path: "frontend/lib/session.ts:18" }
    ],
    usedTypes: ["JWTPayload", "SessionContext", "AuthHeader"],
    activeFileCode: {
      filename: "jwt.ts",
      startLine: 1,
      codeLines: [
        { num: 1, text: "import jwt from 'jsonwebtoken';" },
        { num: 2, text: "export class JWTService {" },
        { num: 3, text: "  public signToken(user: UserClaims): string {" },
        { num: 4, text: "    return jwt.sign(user, process.env.JWT_SECRET!, { expiresIn: '15m' });" },
        { num: 5, text: "  }" },
        { num: 6, text: "  public verifyToken(token: string): UserClaims {" },
        { num: 7, text: "    return jwt.verify(token, process.env.JWT_SECRET!) as UserClaims;" },
        { num: 8, text: "  }" },
        { num: 9, text: "}" }
      ]
    }
  },
  "Which services depend on PaymentService?": {
    timeMs: 980,
    query: "Which services depend on PaymentService?",
    summary: "PaymentService is a high-traffic central dependency called directly by CheckoutAPI, SubscriptionCron, and RefundWorker.",
    steps: [
      {
        num: 1,
        title: "Checkout Flow",
        description: "CheckoutAPI calls PaymentService.processPayment() during customer cart settlement."
      },
      {
        num: 2,
        title: "Recurring Subscriptions",
        description: "SubscriptionCron invokes PaymentService.chargeRecurring() on daily billing schedules."
      },
      {
        num: 3,
        title: "Refunds Processing",
        description: "RefundWorker delegates reversal commands to PaymentService.refundTransaction()."
      }
    ],
    references: [
      { file: "src/services/payment_service.ts", lines: "Lines 1-120" },
      { file: "src/controllers/checkout.ts", lines: "Lines 40-75" }
    ],
    callers: [
      { name: "CheckoutAPI", path: "api/controllers/checkout.ts" },
      { name: "SubscriptionCron", path: "workers/billing/renew.ts" },
      { name: "RefundWorker", path: "workers/refunds/process.ts" }
    ],
    usedTypes: ["PaymentRequest", "ChargeResult", "RefundPayload"],
    activeFileCode: {
      filename: "payment_service.ts",
      startLine: 12,
      codeLines: [
        { num: 12, text: "export class PaymentService {" },
        { num: 13, text: "  public async processPayment(req: PaymentRequest): Promise<ChargeResult> {" },
        { num: 14, text: "    // High-risk transaction handler", highlight: true },
        { num: 15, text: "    return await this.stripeClient.charges.create(req);" },
        { num: 16, text: "  }" },
        { num: 17, text: "}" }
      ]
    }
  }
};

export const MOCK_IMPACT_DATA: ImpactAnalysis = {
  targetSymbol: "PaymentService.processPayment()",
  overallRisk: "HIGH",
  directDependents: 8,
  transitiveDependents: 17,
  affectedFiles: [
    { file: "src/services/order_service.ts", risk: "MEDIUM" },
    { file: "src/services/cart_service.ts", risk: "LOW" },
    { file: "src/controllers/order_controller.ts", risk: "HIGH", exposed: true },
    { file: "src/utils/payment_helpers.ts", risk: "LOW" },
    { file: "src/api/routes/checkout.ts", risk: "MEDIUM" },
    { file: "tests/services/payment.spec.ts", risk: "LOW" },
    { file: "src/types/payment_types.d.ts", risk: "LOW" }
  ],
  treeNode: {
    symbol: "PaymentService.processPayment()",
    type: "Method",
    children: [
      {
        symbol: "OrderService.handleCheckout()",
        relation: "Direct Call",
        children: [
          {
            symbol: "OrderController.post()",
            relation: "Exposed Endpoint",
            isHighRisk: true
          }
        ]
      },
      {
        symbol: "CartService.validateTotal()",
        relation: "Type Dependency"
      }
    ]
  }
};

export const MOCK_SYMBOLS: CodeSymbol[] = [
  { id: '1', name: 'OrderService', kind: 'class', file: 'src/services/order_service.ts', line: 18, visibility: 'public', callersCount: 12 },
  { id: '2', name: 'createOrder', kind: 'function', file: 'src/services/order_service.ts', line: 27, visibility: 'public', callersCount: 8 },
  { id: '3', name: 'PaymentGateway', kind: 'interface', file: 'src/types/payment.ts', line: 5, visibility: 'public', callersCount: 15 },
  { id: '4', name: 'processPayment', kind: 'function', file: 'src/services/payment_service.ts', line: 13, visibility: 'public', callersCount: 25 },
  { id: '5', name: 'JWTService', kind: 'class', file: 'src/services/jwt.ts', line: 2, visibility: 'public', callersCount: 18 },
  { id: '6', name: 'InventoryClient', kind: 'class', file: 'src/clients/inventory.ts', line: 10, visibility: 'public', callersCount: 6 },
  { id: '7', name: 'OrderSchema', kind: 'variable', file: 'src/schemas/order.ts', line: 4, visibility: 'public', callersCount: 9 },
  { id: '8', name: 'SubscriptionWorker', kind: 'class', file: 'workers/billing/renew.ts', line: 15, visibility: 'public', callersCount: 4 },
];

export const MOCK_FILES: FileItem[] = [
  {
    path: 'src/services/order_service.ts',
    size: '4.2 KB',
    lines: 91,
    language: 'TypeScript',
    content: `import { OrderPayload, OrderResult } from '../types/order';
import { InventoryClient } from '../clients/inventory';
import { PaymentGateway } from '../services/payment';
import { OrderSchema } from '../schemas/order';

export class OrderService {
    private inventoryClient: InventoryClient;
    private paymentGateway: PaymentGateway;

    constructor(deps: OrderServiceDeps) {
        this.inventoryClient = deps.inventoryClient;
        this.paymentGateway = deps.paymentGateway;
    }

    public async createOrder(payload: OrderPayload): Promise<OrderResult> {
        // 1. Validation
        const validData = OrderSchema.parse(payload);
        
        // 2. Inventory Check & Lock
        const lockId = await this.inventoryClient.reserve(validData.items);
        if (!lockId) {
            throw new InventoryExhaustedError("Items unavailable");
        }

        // 3. Payment Processing
        const charge = await this.paymentGateway.authorize(validData.token, validData.amount);
        if (charge.status !== 'SUCCESS') {
            await this.inventoryClient.release(lockId);
            throw new PaymentFailedError(charge.error);
        }

        return { orderId: charge.transactionId, status: 'CONFIRMED' };
    }
}`
  },
  {
    path: 'src/services/payment_service.ts',
    size: '3.1 KB',
    lines: 65,
    language: 'TypeScript',
    content: `export class PaymentService {
    public async processPayment(req: PaymentRequest): Promise<ChargeResult> {
        // Direct integration with payment processing gateway
        console.log("Processing payment for transaction:", req.id);
        return { success: true, transactionId: "tx_" + Date.now() };
    }
}`
  },
  {
    path: 'src/controllers/order_controller.ts',
    size: '2.8 KB',
    lines: 48,
    language: 'TypeScript',
    content: `import { Request, Response } from 'express';
import { OrderService } from '../services/order_service';

export class OrderController {
    public static async post(req: Request, res: Response) {
        try {
            const result = await OrderService.createOrder(req.body);
            res.status(201).json(result);
        } catch (err: any) {
            res.status(400).json({ error: err.message });
        }
    }
}`
  },
  {
    path: 'src/schemas/order.ts',
    size: '1.4 KB',
    lines: 32,
    language: 'TypeScript',
    content: `import { z } from 'zod';

export const OrderSchema = z.object({
  items: z.array(z.object({
    id: z.string(),
    quantity: z.number().min(1)
  })),
  token: z.string(),
  amount: z.number().positive()
});`
  }
];
