import { Config } from "@remotion/cli/config";

// The bundle ships inside the workflow function; source maps would double it.
Config.overrideWebpackConfig((config) => ({ ...config, devtool: false }));
