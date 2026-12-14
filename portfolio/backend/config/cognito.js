// Cognito client (used to register / log in) and JWT verifiers (used to protect routes).
const { CognitoIdentityProviderClient } = require("@aws-sdk/client-cognito-identity-provider");
const { CognitoJwtVerifier } = require("aws-jwt-verify");
const env = require("./env");

// On EC2 the SDK automatically uses the instance's IAM role. No keys in code.
const cognito = new CognitoIdentityProviderClient({ region: env.region });

const accessVerifier = CognitoJwtVerifier.create({
  userPoolId: env.userPoolId,
  tokenUse: "access",
  clientId: env.clientId,
});

const idVerifier = CognitoJwtVerifier.create({
  userPoolId: env.userPoolId,
  tokenUse: "id",
  clientId: env.clientId,
});

module.exports = { cognito, accessVerifier, idVerifier };
