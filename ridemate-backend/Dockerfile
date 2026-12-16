# ---------- Stage 1: BUILD the jar (this stage is thrown away afterwards) ----------
# Start from an image that has Maven + JDK 21 pre-installed (needed only to compile the code)
FROM maven:3.9-eclipse-temurin-21 AS build

# Set the working folder inside the container; all following commands run here
WORKDIR /app

# Copy ONLY pom.xml first so Docker can cache the downloaded dependencies layer
COPY pom.xml .

# Download all dependencies now; this layer is reused until pom.xml changes (faster rebuilds)
RUN mvn dependency:go-offline -B

# Now copy the actual source code (changes often, so it comes after the dependency step)
COPY src ./src

# Compile and package the app into a runnable jar; skip tests here to keep the image build fast
RUN mvn clean package -DskipTests -B

# ---------- Stage 2: RUN the jar (this is the final, small image) ----------
# Use a JRE-only image (no Maven, no compiler), which is much smaller than the build image
FROM eclipse-temurin:21-jre

# Set the working folder inside the final container
WORKDIR /app

# Create a non-root user so the app does not run with full admin rights (safer)
RUN useradd --system --create-home ridemate

# Copy only the finished jar from the build stage; nothing else is carried over
COPY --from=build /app/target/*.jar app.jar

# Switch to the non-root user for everything that follows
USER ridemate

# Document that the app listens on port 8080 (docker-compose does the actual port mapping)
EXPOSE 8080

# Start the Spring Boot app when the container starts
ENTRYPOINT ["java", "-jar", "app.jar"]
