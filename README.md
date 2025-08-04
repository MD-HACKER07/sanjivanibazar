# Sanjivani University Bazar

An innovative eCommerce platform designed specifically for the Sanjivani University community, empowering students, faculty, and local vendors through a centralized digital marketplace.

## 🎯 Features

### Core Functionality
- **Buy, Sell, Rent & Exchange**: Complete marketplace for various transaction types
- **Secure Authentication**: University email verification system
- **Real-time Chat**: Instant messaging between buyers and sellers
- **Product Reviews**: Rating and review system for products and users
- **Smart Filters**: Advanced search and filtering capabilities
- **Multiple Payment Options**: UPI, Cards, COD, and Digital Wallets

### Product Categories
- 📚 Books & Academic Materials
- 💻 Electronics & Gadgets
- 🎓 College Merchandise
- 🍕 Food Items
- 🔧 Project Components
- 🎟️ Event Tickets
- ✏️ Stationery
- 👕 Clothing
- ⚽ Sports Equipment
- 🪑 Furniture
- 🚗 Vehicles
- 🛠️ Services

### Security & Trust
- **Verified Student Listings**: University email verification
- **User Rating System**: Build trust through reviews
- **Secure Transactions**: Protected payment processing
- **Report System**: Community moderation tools

## 🚀 Getting Started

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or cloud)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd sanjivani-university-bazar
   ```

2. **Install backend dependencies**
   ```bash
   npm install
   ```

3. **Install frontend dependencies**
   ```bash
   cd client
   npm install
   cd ..
   ```

4. **Environment Setup**
   - Copy `.env.example` to `.env`
   - Update the environment variables:
     ```env
     NODE_ENV=development
     PORT=5000
     MONGODB_URI=mongodb://localhost:27017/sanjivani-bazar
     JWT_SECRET=your_super_secret_jwt_key
     JWT_EXPIRE=7d
     ```

5. **Start MongoDB**
   Make sure MongoDB is running on your system.

6. **Run the application**
   
   **Development mode (both frontend and backend):**
   ```bash
   npm run dev
   ```
   
   **Backend only:**
   ```bash
   npm run server
   ```
   
   **Frontend only:**
   ```bash
   npm run client
   ```

## 🏗️ Project Structure

```
sanjivani-university-bazar/
├── client/                 # React frontend application
│   ├── public/
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/         # Page components
│   │   ├── context/       # React context providers
│   │   ├── hooks/         # Custom React hooks
│   │   ├── services/      # API service functions
│   │   ├── utils/         # Utility functions
│   │   └── styles/        # CSS and styling files
│   └── package.json
├── models/                # MongoDB data models
│   ├── User.js           # User model
│   ├── Product.js        # Product model
│   ├── Order.js          # Order model
│   ├── Chat.js           # Chat model
│   └── Review.js         # Review model
├── routes/               # Express API routes
│   ├── auth.js          # Authentication routes
│   ├── products.js      # Product management routes
│   ├── users.js         # User management routes
│   ├── orders.js        # Order processing routes
│   ├── chat.js          # Chat functionality routes
│   ├── reviews.js       # Review system routes
│   └── payments.js      # Payment processing routes
├── middleware/          # Express middleware
│   └── auth.js         # Authentication middleware
├── uploads/            # File upload directory
│   └── products/       # Product images
├── server.js           # Express server entry point
├── package.json
└── README.md
```

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user profile
- `PUT /api/auth/profile` - Update user profile
- `POST /api/auth/change-password` - Change password

### Products
- `GET /api/products` - Get all products with filters
- `GET /api/products/:id` - Get single product
- `POST /api/products` - Create new product listing
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product
- `POST /api/products/:id/like` - Like/unlike product

### Orders
- `POST /api/orders` - Create new order
- `GET /api/orders` - Get user orders
- `GET /api/orders/:id` - Get single order
- `PUT /api/orders/:id/status` - Update order status
- `POST /api/orders/:id/cancel` - Cancel order

### Chat
- `GET /api/chat` - Get user chats
- `GET /api/chat/:id` - Get chat messages
- `POST /api/chat/:id/message` - Send message
- `POST /api/chat/start` - Start new chat

### Reviews
- `POST /api/reviews` - Create review
- `GET /api/reviews/user/:userId` - Get user reviews
- `GET /api/reviews/product/:productId` - Get product reviews
- `POST /api/reviews/:id/helpful` - Mark review helpful

### Payments
- `POST /api/payments/process` - Process payment
- `POST /api/payments/refund` - Process refund
- `GET /api/payments/methods` - Get payment methods

## 🎨 Frontend Technologies

- **React 18**: Modern React with hooks and functional components
- **React Router**: Client-side routing
- **Context API**: State management
- **Axios**: HTTP client for API calls
- **Socket.io Client**: Real-time chat functionality
- **Material-UI / Tailwind CSS**: UI component library and styling
- **React Hook Form**: Form handling and validation

## 🔒 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Input Validation**: Server-side validation using express-validator
- **Rate Limiting**: API rate limiting to prevent abuse
- **Helmet**: Security headers for Express
- **CORS**: Cross-origin resource sharing configuration
- **File Upload Security**: Secure file upload with type and size validation

## 🌟 Future Enhancements

### Phase 2 Features
- **AI-based Recommendations**: Personalized product suggestions
- **Advanced Rental System**: Long-term rental management
- **Lost & Found Module**: Campus lost and found system
- **PWA Support**: Progressive Web App capabilities
- **Mobile App**: Native mobile applications
- **Analytics Dashboard**: Admin analytics and insights
- **Notification System**: Email and push notifications
- **Advanced Search**: Elasticsearch integration
- **Multi-language Support**: Hindi and English language options

### Phase 3 Features
- **Vendor Management**: Advanced vendor onboarding and management
- **Inventory Management**: Stock tracking and management
- **Bulk Operations**: Bulk product management
- **Advanced Reporting**: Detailed sales and usage reports
- **Integration APIs**: Third-party service integrations
- **Campus Events Integration**: Event ticket sales and management

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🏫 About Sanjivani University

This platform is specifically designed for the Sanjivani University community, fostering entrepreneurship, convenience, and safe commerce within the campus ecosystem.

## 📞 Support

For support and queries, please contact:
- Email: support@sanjivanibazar.edu.in
- Campus IT Support: ext. 1234

---

**Built with ❤️ for the Sanjivani University Community**
