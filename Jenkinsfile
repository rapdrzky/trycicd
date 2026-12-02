pipeline {
  agent any

  environment {
    IMAGE_BASE = 'trycicd'
    IMAGE_TAG  = "${env.GIT_COMMIT?.take(8)}"
  }

  tools {
    nodejs 'node22'
  }

  stages {
    stage('Checkout') {
      steps { checkout scm }
    }

    stage('Install') {
      steps { sh 'npm ci' }
    }

    stage('Lint') {
      steps { sh 'npm run lint' }
    }

    stage('Test') {
      steps { sh 'npm test' }
    }

    stage('Coverage') {
      steps {
        sh 'npm run coverage -w backend'
        sh 'npm run coverage -w frontend'
      }
    }

    stage('Build') {
      steps { sh 'npm run build' }
    }

    stage('Docker image') {
      steps {
        script {
          docker.build("${IMAGE_BASE}:${IMAGE_TAG}")
        }
      }
    }

    stage('Push') {
      when { expression { return env.DOCKER_REGISTRY?.trim() } }
      steps {
        script {
          docker.withRegistry("https://${env.DOCKER_REGISTRY}", 'docker-credentials') {
            def img = docker.image("${IMAGE_BASE}:${IMAGE_TAG}")
            img.push()
            img.push('latest')
          }
        }
      }
    }
  }

  post {
    failure {
      echo "Build failed on ${env.BRANCH_NAME} (${env.GIT_COMMIT})"
    }
  }
}
