# ---------- Stage 1: BUILD the React app into static files (thrown away afterwards) ----------
# Node 20 image on Alpine Linux (a tiny Linux), used only to compile the React code
FROM node:20-alpine AS build

# Set the working folder inside the container
WORKDIR /app

# Copy only the dependency list first so Docker can cache the npm install layer
COPY package.json package-lock.json ./

# Install exact dependency versions from package-lock.json (clean, repeatable install)
RUN npm ci

# Copy the rest of the source code (changes often, so it comes after npm ci)
COPY . .

# React bakes these URLs into the JS at build time; the BROWSER calls them, so they point to localhost
ARG REACT_APP_API_URL=http://localhost:8080/api
# Same idea for the WebSocket (live chat) URL
ARG REACT_APP_WS_URL=http://localhost:8080/ws
# Expose the build arguments as environment variables so react-scripts can read them
ENV REACT_APP_API_URL=$REACT_APP_API_URL REACT_APP_WS_URL=$REACT_APP_WS_URL

# Create the optimized production build into the /app/build folder
RUN npm run build

# ---------- Stage 2: SERVE the static files with nginx (this is the final small image) ----------
# nginx is a fast web server; the final image has no Node and no source code
FROM nginx:alpine

# Replace nginx's default config with ours (it makes React page refreshes work)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy only the built static files from the build stage into nginx's web folder
COPY --from=build /app/build /usr/share/nginx/html

# Document that nginx listens on port 80 inside the container
EXPOSE 80

# nginx starts automatically from the base image, so no CMD is needed
